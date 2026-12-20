import { createRemoteJWKSet, customFetch, jwtVerify } from "jose";
import { readConfig } from "../core/config.js";
import { CliError } from "../core/errors.js";
import { sanitizeTerminalText, writeOutput } from "../core/output.js";
import { debug, info } from "../core/logger.js";
import { translateText } from "../core/i18n.js";
import { advanceAuthGeneration, deleteVault, loadTokens, readAuthGeneration, saveTokens, withVaultLock, type StoredTokens } from "./vault.js";
import { resolveVaultPassphrase } from "./passphrase.js";
import { access } from "node:fs/promises";
import { constants } from "node:fs";
import { getVaultPath } from "./vault.js";

const DEFAULT_ISSUER = "https://id.centralmacatuba.qzz.io";
// Registered CM ID client for the official CLI (public native client, device flow).
export const DEFAULT_CLIENT_ID = "mBsfwLdpVGOtFgIKeRrAuTHhlGRzGgAN";
export const DEFAULT_SCOPES = "openid profile offline_access";
export const CM_ID_UNAVAILABLE_MESSAGE =
  "The CM ID is not available yet or is temporarily unavailable. Try again later.";

export function resolveClientId(configured?: string): string {
  return configured?.trim() || DEFAULT_CLIENT_ID;
}
const DEVICE_GRANT = "urn:ietf:params:oauth:grant-type:device_code";

export interface OidcMetadata {
  issuer: string;
  device_authorization_endpoint?: string;
  token_endpoint: string;
  jwks_uri: string;
  userinfo_endpoint: string;
  revocation_endpoint?: string;
  id_token_signing_alg_values_supported?: unknown;
}

// CM ID signs ID Tokens with ES256 (EC P-256) since 2026-12-20; the
// previous EdDSA/OKP keys are not accepted by every relying party
// (Cloudflare Access cannot verify them), so EdDSA tokens are rejected.
export const ID_TOKEN_SIGNING_ALGORITHM = "ES256";

export function resolveIdTokenAlgorithms(metadata: OidcMetadata): string[] {
  const advertised = metadata.id_token_signing_alg_values_supported;
  if (advertised === undefined) return [ID_TOKEN_SIGNING_ALGORITHM];
  if (!Array.isArray(advertised) || advertised.some((value) => typeof value !== "string")) {
    throw new CliError("CM ID discovery returned invalid ID Token signing algorithms.", 1);
  }
  if (!advertised.includes(ID_TOKEN_SIGNING_ALGORITHM)) {
    throw new CliError(
      `CM ID does not advertise ${ID_TOKEN_SIGNING_ALGORITHM} ID Token signing; refusing to accept another algorithm.`,
      1,
    );
  }
  return [ID_TOKEN_SIGNING_ALGORITHM];
}

interface DeviceAuthorizationResponse {
  device_code: string;
  user_code: string;
  verification_uri: string;
  verification_uri_complete?: string;
  expires_in: number;
  interval?: number;
}

interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  id_token: string;
  refresh_token?: string;
  scope?: string;
}

interface Identity {
  sub: string;
  name?: string;
  preferred_username?: string;
  email?: string;
  email_verified?: boolean;
  locale?: string;
}

export function validateIssuerOrigin(value: string, allowCustomIssuer = false): string {
  if (/[\u0000-\u001F\u007F-\u009F]/.test(value)) throw new CliError("The CM ID issuer URL contains terminal control characters.", 2);
  let parsed: URL;
  try { parsed = new URL(value); } catch { throw new CliError("The configured CM ID issuer URL is invalid.", 2); }
  const issuer = value.replace(/\/+$/, "");
  if (parsed.protocol !== "https:" || parsed.origin !== issuer || parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new CliError("The CM ID issuer must be an HTTPS origin without credentials, path, query or fragment.", 2);
  }
  if (issuer !== DEFAULT_ISSUER && !allowCustomIssuer) {
    throw new CliError("Custom CM ID issuers are disabled. Set id.allowCustomIssuer=true in the active profile only if you explicitly trust that issuer.", 2);
  }
  return issuer;
}

async function getSettings(): Promise<{ issuer: string; clientId: string; scopes: string }> {
  const config = await readConfig();
  const profile = config.profiles[config.activeProfile] ?? {};
  const issuer = validateIssuerOrigin(
    profile["id.issuer"] || DEFAULT_ISSUER,
    profile["id.allowCustomIssuer"] === "true",
  );
  const clientId = resolveClientId(profile["id.clientId"]);
  const scopes = profile["id.scopes"] || DEFAULT_SCOPES;
  return { issuer, clientId, scopes };
}

export async function discoverOidcMetadata(issuer: string): Promise<OidcMetadata> {
  // Revalidate here so direct callers cannot bypass the issuer checks;
  // the custom-issuer opt-in gate itself stays in getSettings().
  const validatedIssuer = validateIssuerOrigin(issuer, true);
  debug(`Discovering OIDC metadata from ${validatedIssuer}`);
  let response: Response;
  try {
    // False positive (SSRF): validatedIssuer is a pure HTTPS origin, a
    // custom issuer requires the user's explicit opt-in, redirects are
    // forbidden below and discovery endpoints are checked same-origin.
    // nosemgrep
    response = await fetch(`${validatedIssuer}/.well-known/openid-configuration`, {
      headers: { accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    // Network failure, DNS failure or timeout: the issuer is not reachable
    // (for example, the CM ID has not been deployed yet). Report that
    // clearly instead of surfacing a raw fetch error.
    throw new CliError(CM_ID_UNAVAILABLE_MESSAGE, 1);
  }
  if (response.status === 404 || response.status >= 500) {
    // 404: no issuer deployed at this origin yet. 5xx: includes the
    // launch gate's 503 while the service is not open.
    throw new CliError(CM_ID_UNAVAILABLE_MESSAGE, 1);
  }
  if (!response.ok) throw new CliError(`CM ID discovery failed with HTTP ${response.status}.`, 1);
  const metadata: unknown = await response.json().catch(() => null);
  if (!metadata || typeof metadata !== "object") throw new CliError("CM ID returned invalid discovery metadata.", 1);
  const value = metadata as OidcMetadata;
  if (value.issuer !== validatedIssuer || !value.token_endpoint || !value.jwks_uri || !value.userinfo_endpoint) {
    throw new CliError("CM ID discovery metadata is incomplete or has an unexpected issuer.", 1);
  }
  const endpoints = [value.token_endpoint, value.jwks_uri, value.userinfo_endpoint,
    value.device_authorization_endpoint, value.revocation_endpoint].filter((item): item is string => Boolean(item));
  for (const endpoint of endpoints) {
    if (/[\\u0000-\\u001F\\u007F-\\u009F]/.test(endpoint)) throw new CliError("CM ID discovery returned an endpoint containing control characters.", 1);
    const url = new URL(endpoint);
    if (url.protocol !== "https:" || url.origin !== validatedIssuer || url.username || url.password) {
      throw new CliError("CM ID discovery returned an endpoint outside the trusted HTTPS issuer origin.", 1);
    }
  }
  if (!value.device_authorization_endpoint) {
    throw new CliError("The configured CM ID issuer does not advertise OAuth Device Authorization.", 1);
  }
  resolveIdTokenAlgorithms(value);
  return value;
}

async function parseJson(response: Response): Promise<Record<string, unknown>> {
  const value: unknown = await response.json().catch(() => null);
  if (!value || typeof value !== "object") throw new CliError("CM ID returned an invalid JSON response.", 1);
  return value as Record<string, unknown>;
}

const jwksCache = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

function getRemoteJwks(metadata: OidcMetadata): ReturnType<typeof createRemoteJWKSet> {
  const cached = jwksCache.get(metadata.jwks_uri);
  if (cached) return cached;
  const issuerOrigin = new URL(metadata.issuer).origin;
  const safeFetch: typeof fetch = (input, init) => {
    const requestUrl = input instanceof Request ? new URL(input.url) : new URL(input.toString());
    if (requestUrl.protocol !== "https:" || requestUrl.origin !== issuerOrigin ||
        requestUrl.username || requestUrl.password) {
      throw new CliError("The CM ID JWKS request escaped the validated issuer origin.", 2);
    }
    return fetch(input, {
      ...init,
      redirect: "error",
      signal: init?.signal ?? AbortSignal.timeout(15_000),
    });
  };
  const jwks = createRemoteJWKSet(new URL(metadata.jwks_uri), { [customFetch]: safeFetch });
  jwksCache.set(metadata.jwks_uri, jwks);
  return jwks;
}

export async function verifyIdToken(idToken: string, metadata: OidcMetadata, clientId: string, clockToleranceSeconds = 0): Promise<Identity> {
  const algorithms = resolveIdTokenAlgorithms(metadata);
  try {
    const jwks = getRemoteJwks(metadata);
    const { payload } = await jwtVerify(idToken, jwks, {
      issuer: metadata.issuer,
      audience: clientId,
      algorithms,
      clockTolerance: clockToleranceSeconds,
    });
    const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
    if ((audiences.length > 1 && payload.azp !== clientId) ||
        (payload.azp !== undefined && payload.azp !== clientId)) {
      throw new Error("ID Token authorized party does not match the CLI client.");
    }
    if (typeof payload.exp !== "number" || typeof payload.iat !== "number") {
      throw new Error("ID Token is missing required time claims.");
    }
    if (typeof payload.sub !== "string" || !payload.sub) {
      throw new Error("ID Token has no subject.");
    }
    return {
      sub: payload.sub,
      ...(typeof payload.name === "string" ? { name: payload.name } : {}),
      ...(typeof payload.preferred_username === "string" ? { preferred_username: payload.preferred_username } : {}),
      ...(typeof payload.email === "string" ? { email: payload.email } : {}),
      ...(typeof payload.email_verified === "boolean" ? { email_verified: payload.email_verified } : {}),
      ...(typeof payload.locale === "string" ? { locale: payload.locale } : {}),
    };
  } catch {
    throw new CliError("CM ID returned an invalid ID Token; the session was not saved.", 1);
  }
}

async function requestDeviceCode(metadata: OidcMetadata, clientId: string, scopes: string): Promise<DeviceAuthorizationResponse> {
  const endpoint = metadata.device_authorization_endpoint;
  if (!endpoint) throw new CliError("The configured CM ID issuer does not advertise OAuth Device Authorization.", 1);
  const body = new URLSearchParams({ client_id: clientId, scope: scopes });
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
    body,
    redirect: "error",
    signal: AbortSignal.timeout(15_000),
  });
  if (response.status === 404 || response.status >= 500) throw new CliError(CM_ID_UNAVAILABLE_MESSAGE, 1);
  const data = await parseJson(response);
  if (!response.ok) throw new CliError("CM ID rejected the device authorization request. Check that this native client is enabled for the device grant.", 1);
  if (typeof data.device_code !== "string" || typeof data.user_code !== "string" ||
      !/^[A-Za-z0-9-]{4,32}$/.test(data.user_code) ||
      typeof data.verification_uri !== "string" || typeof data.expires_in !== "number" ||
      !Number.isFinite(data.expires_in) || data.expires_in <= 0 || data.expires_in > 86_400) {
    throw new CliError("CM ID returned an incomplete device authorization response.", 1);
  }
  const verificationUrls = [data.verification_uri, data.verification_uri_complete]
    .filter((value): value is string => typeof value === "string");
  for (const value of verificationUrls) {
    if (/[\\u0000-\\u001F\\u007F-\\u009F]/.test(value)) throw new CliError("CM ID returned a device verification URL containing control characters.", 1);
    const url = new URL(value);
    if (url.protocol !== "https:" || url.origin !== metadata.issuer || url.username || url.password) {
      throw new CliError("CM ID returned a device verification URL outside the trusted issuer origin.", 1);
    }
  }
  return data as unknown as DeviceAuthorizationResponse;
}

async function pollForTokens(
  metadata: OidcMetadata,
  clientId: string,
  device: DeviceAuthorizationResponse,
): Promise<TokenResponse> {
  const expiresAt = Date.now() + Math.min(device.expires_in, 86_400) * 1000;
  const suppliedInterval = typeof device.interval === "number" && Number.isFinite(device.interval) ? device.interval : 5;
  let interval = Math.max(1, Math.min(suppliedInterval, 60));
  while (Date.now() < expiresAt) {
    await new Promise((resolve) => setTimeout(resolve, interval * 1000));
    const response = await fetch(metadata.token_endpoint, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
      redirect: "error",
      body: new URLSearchParams({
        grant_type: DEVICE_GRANT,
        device_code: device.device_code,
        client_id: clientId,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const data = await parseJson(response);
    if (response.ok) {
      if (typeof data.access_token !== "string" || typeof data.id_token !== "string" ||
          typeof data.token_type !== "string" || typeof data.expires_in !== "number" ||
          !Number.isFinite(data.expires_in) || data.expires_in <= 0 || data.expires_in > 31_536_000) {
        throw new CliError("CM ID returned an incomplete token response.", 1);
      }
      return data as unknown as TokenResponse;
    }
    const error = typeof data.error === "string" ? data.error : "unknown_error";
    if (error === "authorization_pending") continue;
    if (error === "slow_down") { interval = Math.min(interval + 5, 60); continue; }
    if (error === "access_denied") throw new CliError("The CM ID sign-in request was denied.", 1);
    if (error === "expired_token") throw new CliError("The CM ID device code expired. Run login again.", 1);
    throw new CliError(`CM ID token polling failed (${error}).`, 1);
  }
  throw new CliError("The CM ID device code expired before approval. Run login again.", 1);
}

function toStoredTokens(tokens: TokenResponse): StoredTokens {
  if (tokens.token_type.toLowerCase() !== "bearer") {
    throw new CliError("This CLI currently supports Bearer tokens for interactive CM ID sessions.", 1);
  }
  if (!Number.isFinite(tokens.expires_in) || tokens.expires_in <= 0 || tokens.expires_in > 31_536_000) {
    throw new CliError("CM ID returned an invalid token expiry.", 1);
  }
  return {
    access_token: tokens.access_token,
    token_type: tokens.token_type,
    expires_at: (() => { const value = Date.now() + tokens.expires_in * 1000; if (!Number.isFinite(value) || !Number.isFinite(new Date(value).getTime())) throw new CliError("CM ID returned an invalid token expiry.", 1); return value; })(),
    id_token: tokens.id_token,
    ...(tokens.refresh_token ? { refresh_token: tokens.refresh_token } : {}),
    ...(tokens.scope ? { scope: tokens.scope } : {}),
  };
}

async function refreshIfNeeded(
  stored: StoredTokens,
  metadata: OidcMetadata,
  clientId: string,
  passphrase: string,
): Promise<{ tokens: StoredTokens; identity: Identity }> {
  if (stored.logout_pending) throw new CliError("CM ID logout is pending. Run id logout again to finish local cleanup and retry remote revocation.", 2);
  let current = stored;
  let identity: Identity | undefined = stored.identity;
  if (!identity) {
    try {
      identity = await verifyIdToken(current.id_token, metadata, clientId);
    } catch {
      // Older vaults may not persist identity separately. Re-verify the signed
      // stored ID Token with bounded clock tolerance only to recover its subject;
      // the access token is still refreshed and the ID Token is never used as auth.
      try {
        identity = await verifyIdToken(current.id_token, metadata, clientId, 31_536_000);
      } catch {
        throw new CliError("The existing CM ID subject cannot be established safely. Run id login again.", 2);
      }
    }
  }
  const previousSubject = identity.sub;

  if (current.expires_at <= Date.now() + 60_000 || !identity) {
    debug("Refreshing the CM ID session");
    if (!current.refresh_token) throw new CliError("The CM ID session expired. Run centralmacatuba id login again.", 2);
    const response = await fetch(metadata.token_endpoint, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
      redirect: "error",
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: current.refresh_token,
        client_id: clientId,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const data = await parseJson(response);
    if (!response.ok || typeof data.access_token !== "string" || typeof data.expires_in !== "number" ||
        !Number.isFinite(data.expires_in) || data.expires_in <= 0 || data.expires_in > 31_536_000) {
      throw new CliError("The CM ID refresh token was rejected. Run centralmacatuba id login again.", 2);
    }
    const refreshedIdToken = typeof data.id_token === "string" ? data.id_token : current.id_token;
    if (typeof data.refresh_token === "string") {
      // Persist rotation before ID-token verification or any other fallible step.
      try {
        await saveTokens({ ...current, refresh_token: data.refresh_token }, passphrase);
      } catch {
        throw new CliError("CM ID rotated the refresh token, but the new token could not be saved securely. Run centralmacatuba id login again before retrying.", 2);
      }
    }
    if (typeof data.id_token === "string") {
      const refreshedIdentity = await verifyIdToken(refreshedIdToken, metadata, clientId);
      if (refreshedIdentity.sub !== previousSubject) {
        throw new CliError("CM ID refresh returned a different account subject; the existing session identity was preserved.", 2);
      }
      identity = refreshedIdentity;
    }
    if (!identity) throw new CliError("CM ID refresh response omitted an ID Token and no previously verified identity is available.", 2);
    current = {
      ...current,
      access_token: data.access_token,
      expires_at: Date.now() + data.expires_in * 1000,
      id_token: refreshedIdToken,
      ...(typeof data.refresh_token === "string" ? { refresh_token: data.refresh_token } : {}),
      ...(typeof data.scope === "string" ? { scope: data.scope } : {}),
      identity,
    };
  }

  if (!identity) throw new CliError("CM ID identity could not be verified. Run login again.", 2);
  return { tokens: current, identity };
}

export async function revokeOAuthToken(
  metadata: OidcMetadata,
  clientId: string,
  token: string,
  tokenTypeHint: "refresh_token" | "access_token",
): Promise<void> {
  if (!metadata.revocation_endpoint) {
    throw new CliError("The CM ID issuer does not publish a revocation endpoint. The local session was preserved; use id logout --local-only only if you accept that remote tokens may remain active.", 2);
  }
  const response = await fetch(metadata.revocation_endpoint, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    redirect: "error",
    body: new URLSearchParams({ token, token_type_hint: tokenTypeHint, client_id: clientId }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    throw new CliError(`CM ID token revocation failed with HTTP ${response.status}. The encrypted session remains pending; retry id logout or use --local-only.`, 1);
  }
}

async function loginToCmIdLocked(json = false): Promise<void> {
  const { issuer, clientId, scopes } = await getSettings();
  // Confirm the issuer answers before asking for the vault passphrase, so an
  // unavailable CM ID fails fast with a clear message.
  const metadata = await discoverOidcMetadata(issuer);
  const generation = await withVaultLock(async () => {
    try {
      await access(getVaultPath(), constants.F_OK);
      throw new CliError("A local CM ID session already exists. Log out with its matching profile before starting a new login, so its refresh token is not orphaned.", 2);
    } catch (error) {
      if (error instanceof CliError) throw error;
      if (!(error instanceof Error && "code" in error && error.code === "ENOENT")) throw error;
    }
    return advanceAuthGeneration();
  });
  const passphrase = await resolveVaultPassphrase(true);
  debug("Requesting OAuth Device Authorization code");
  const device = await requestDeviceCode(metadata, clientId, scopes);
  const verificationUrl = device.verification_uri_complete || device.verification_uri;
  process.stderr.write(`${translateText("Authorize Central Macatuba CLI in your browser:")}\n`);
  process.stderr.write(`  ${sanitizeTerminalText(verificationUrl)}\n`);
  if (!device.verification_uri_complete) process.stderr.write(`${translateText(`Enter code: ${device.user_code}`)}\n`);
  info("Waiting for approval...");

  const tokenResponse = await pollForTokens(metadata, clientId, device);
  let identity: Identity;
  try {
    identity = await verifyIdToken(tokenResponse.id_token, metadata, clientId);
    const tokens: StoredTokens = { ...toStoredTokens(tokenResponse), issuer, client_id: clientId, identity };
    await withVaultLock(async () => {
      if (await readAuthGeneration() !== generation) {
        throw new CliError("This CM ID login attempt was canceled or superseded by another login/logout operation.", 2);
      }
      try {
        await access(getVaultPath(), constants.F_OK);
        throw new CliError("Another CM ID login completed while this authorization was pending. The new session was preserved.", 2);
      } catch (error) {
        if (error instanceof CliError) throw error;
        if (!(error instanceof Error && "code" in error && error.code === "ENOENT")) throw error;
      }
      await saveTokens(tokens, passphrase);
    });
  } catch (error) {
    try {
      await revokeOAuthToken(
        metadata,
        clientId,
        tokenResponse.refresh_token ?? tokenResponse.access_token,
        tokenResponse.refresh_token ? "refresh_token" : "access_token",
      );
    } catch {
      throw new CliError("CM ID login failed after tokens were issued, and remote revocation could not be confirmed. The provider may keep the session active until it expires.", 2);
    }
    throw error;
  }
  if (json) {
    writeOutput({ authenticated: true, issuer, identity }, { json: true });
  } else {
    process.stdout.write(`${translateText(`Authenticated as ${identity.preferred_username || identity.name || identity.email || identity.sub}.`)}\n${translateText("Credentials are encrypted in the local CM ID vault.")}\n`);
  }
}

export async function loginToCmId(json = false): Promise<void> {
  return loginToCmIdLocked(json);
}

async function readLocalSession(passphrase: string): Promise<StoredTokens> {
  try {
    return await loadTokens(passphrase);
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      throw new CliError("No local CM ID session was found. Run centralmacatuba id login.", 2);
    }
    throw error;
  }
}

async function whoAmICmIdLocked(json = false): Promise<void> {
  const { issuer, clientId } = await getSettings();
  const metadata = await discoverOidcMetadata(issuer);
  const passphrase = await resolveVaultPassphrase(false);
  const stored = await readLocalSession(passphrase);
  if (stored.issuer !== issuer || stored.client_id !== clientId) {
    throw new CliError("The saved CM ID session belongs to a different issuer or client ID. Switch to the original profile or log in again.", 2);
  }

  if (stored.logout_pending) throw new CliError("CM ID logout is pending. Run id logout again before using this session.", 2);
  const refreshed = await refreshIfNeeded(stored, metadata, clientId, passphrase);
  if (refreshed.tokens !== stored) await saveTokens(refreshed.tokens, passphrase);
  const response = await fetch(metadata.userinfo_endpoint, {
    headers: { authorization: `Bearer ${refreshed.tokens.access_token}`, accept: "application/json" },
    redirect: "error",
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new CliError(`CM ID UserInfo failed with HTTP ${response.status}. Run login again if the session was revoked.`, 1);
  const userInfo = await parseJson(response);
  if (userInfo.sub !== refreshed.identity.sub) {
    throw new CliError("CM ID UserInfo subject does not match the verified ID Token.", 1);
  }
  const identity = {
    ...refreshed.identity,
    ...(typeof userInfo.name === "string" ? { name: userInfo.name } : {}),
    ...(typeof userInfo.preferred_username === "string" ? { preferred_username: userInfo.preferred_username } : {}),
    ...(typeof userInfo.email === "string" ? { email: userInfo.email } : {}),
    ...(typeof userInfo.email_verified === "boolean" ? { email_verified: userInfo.email_verified } : {}),
    ...(typeof userInfo.locale === "string" ? { locale: userInfo.locale } : {}),
  };
  if (json) {
    writeOutput({ authenticated: true, issuer, identity }, { json: true });
  } else {
    process.stdout.write([
      translateText(`Account: ${identity.preferred_username || identity.name || identity.sub}`),
      ...(identity.email ? [translateText(`Email: ${identity.email}`)] : []),
      translateText(`Issuer: ${issuer}`),
      translateText(`Subject: ${identity.sub}`),
    ].join("\n") + "\n");
  }
}

export async function whoAmICmId(json = false): Promise<void> {
  return withVaultLock(() => whoAmICmIdLocked(json));
}

export function assertVaultMatchesProfile(stored: StoredTokens, issuer: string, clientId: string): void {
  if (stored.issuer !== issuer || stored.client_id !== clientId) {
    throw new CliError("The saved CM ID session belongs to a different issuer or client ID. Switch to the matching profile before logging out; the vault was preserved.", 2);
  }
}

async function logoutFromCmIdLocked(json = false, localOnly = false): Promise<void> {
  await advanceAuthGeneration();
  if (localOnly) {
    await deleteVault();
    writeOutput(json ? { loggedOut: true, localOnly: true, remoteRevoked: false } : "Local CM ID session removed. Remote token revocation was not requested.", { json });
    return;
  }
  const { issuer, clientId } = await getSettings();
  const passphrase = await resolveVaultPassphrase(false);
  const stored = await readLocalSession(passphrase);
  assertVaultMatchesProfile(stored, issuer, clientId);

  await saveTokens({ ...stored, logout_pending: true }, passphrase);
  const metadata = await discoverOidcMetadata(issuer);
  const revocationToken = stored.refresh_token ?? stored.access_token;
  const tokenTypeHint = stored.refresh_token ? "refresh_token" : "access_token";
  if (!revocationToken) throw new CliError("The CM ID vault has no token available for revocation. The local session remains pending.", 2);
  await revokeOAuthToken(metadata, clientId, revocationToken, tokenTypeHint);
  await deleteVault();
  writeOutput(json ? { loggedOut: true, remoteRevoked: true } : "CM ID session closed and token revocation confirmed.", { json });
}
export async function logoutFromCmId(json = false, localOnly = false): Promise<void> {
  return withVaultLock(() => logoutFromCmIdLocked(json, localOnly));
}


export async function statusCmId(json = false): Promise<void> {
  return withVaultLock(async () => {
    const config = await readConfig();
    const profile = config.profiles[config.activeProfile] ?? {};
    const { issuer, clientId } = await getSettings();
    const clientIdSource = profile["id.clientId"]?.trim() ? "custom" : "default";
    try {
      await access(getVaultPath(), constants.F_OK);
    } catch (error) {
      if (error instanceof Error && "code" in error && error.code === "ENOENT") {
        const report = { configured: true, authenticated: false, issuer, clientId, clientIdSource, vault: "not-found" };
        writeOutput(json ? report : translateText("No local CM ID session was found. Run id login to sign in."), { json });
        return;
      }
      throw error;
    }

    const passphrase = await resolveVaultPassphrase(false);
    const stored = await readLocalSession(passphrase);
    if (stored.issuer !== issuer || stored.client_id !== clientId) {
      throw new CliError("The saved CM ID session belongs to a different issuer or client ID. Switch to the original profile or log in again.", 2);
    }
    if (stored.logout_pending) {
      const report = { configured: true, authenticated: false, logoutPending: true, issuer, clientId, clientIdSource, vault: "logout-pending" };
      writeOutput(json ? report : translateText("CM ID logout is pending. Run id logout again to finish cleanup."), { json });
      return;
    }
    const expired = stored.expires_at <= Date.now();
    const identity = stored.identity ?? (expired ? undefined : await verifyIdToken(stored.id_token, await discoverOidcMetadata(issuer), clientId));
    const report = {
      configured: true,
      authenticated: !expired,
      renewable: expired && Boolean(stored.refresh_token),
      issuer,
      clientId,
      clientIdSource,
      ...(identity ? { identity } : {}),
      accessTokenExpiresAt: new Date(stored.expires_at).toISOString(),
      accessTokenExpired: expired,
      refreshTokenAvailable: Boolean(stored.refresh_token),
      vault: "encrypted",
    };
    if (json) {
      writeOutput(report, { json: true });
    } else {
      writeOutput([
        translateText("CM ID session:"),
        ...(identity ? [translateText(`Account: ${identity.preferred_username || identity.name || identity.email || identity.sub}`)] : []),
        translateText(`Issuer: ${issuer}`),
        translateText(`Access token expires at: ${report.accessTokenExpiresAt}`),
        translateText(expired ? "Access token expired; a refresh may be needed." : "Access token is still valid."),
        translateText(stored.refresh_token ? "Refresh token available." : "Refresh token unavailable."),
      ].join("\n"), { json: false });
    }
  });
}

async function probeOidcEndpoint(endpoint: string): Promise<{ reachable: boolean; status: number | null }> {
  try {
    const response = await fetch(endpoint, {
      method: "HEAD",
      headers: { accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 405 || response.status === 501) {
      const fallback = await fetch(endpoint, {
        headers: { accept: "application/json" },
        redirect: "error",
        signal: AbortSignal.timeout(10_000),
      });
      return { reachable: fallback.ok || [400, 401, 403, 405].includes(fallback.status), status: fallback.status };
    }
    return { reachable: response.ok || [400, 401, 403].includes(response.status), status: response.status };
  } catch {
    return { reachable: false, status: null };
  }
}

export async function verifyCmIdConfiguration(json = false): Promise<void> {
  const { issuer, clientId, scopes } = await getSettings();
  const metadata = await discoverOidcMetadata(issuer);
  const [token, jwks, userinfo] = await Promise.all([
    probeOidcEndpoint(metadata.token_endpoint),
    probeOidcEndpoint(metadata.jwks_uri),
    probeOidcEndpoint(metadata.userinfo_endpoint),
  ]);
  const endpoints = {
    deviceAuthorization: Boolean(metadata.device_authorization_endpoint),
    token: token.reachable,
    tokenStatus: token.status,
    jwks: jwks.reachable,
    jwksStatus: jwks.status,
    userinfo: userinfo.reachable,
    userinfoStatus: userinfo.status,
    revocation: Boolean(metadata.revocation_endpoint),
  };
  const valid = endpoints.deviceAuthorization && endpoints.token && endpoints.jwks && endpoints.userinfo;
  const report = {
    valid,
    issuer,
    clientId,
    scopes,
    endpoints,
    deviceAuthorizationSupported: endpoints.deviceAuthorization,
    clientRegistrationVerified: false,
  };
  writeOutput(json ? report : [
    translateText(valid ? "OIDC discovery and local CM ID settings are valid." : "One or more required OIDC endpoints are unavailable."),
    `Issuer: ${issuer}`,
    `Client ID: ${clientId}`,
    translateText(`Token: ${token.reachable ? "available" : "unavailable"} · JWKS: ${jwks.reachable ? "available" : "unavailable"} · UserInfo: ${userinfo.reachable ? "available" : "unavailable"}`),
    translateText(endpoints.deviceAuthorization ? "OAuth Device Authorization: advertised." : "OAuth Device Authorization: not advertised."),
    translateText("Client ID registration and enablement cannot be verified through public discovery."),
  ].join("\n"), { json });
  if (!valid) process.exitCode = 1;
}
