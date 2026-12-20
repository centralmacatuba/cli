import { afterEach, describe, expect, it, vi } from "vitest";
import { SignJWT, exportJWK, generateKeyPair } from "jose";
import {
  resolveIdTokenAlgorithms,
  verifyIdToken,
  type OidcMetadata,
} from "../src/auth/oidc.js";

const issuer = "https://id.centralmacatuba.qzz.io";
const clientId = "test-client";

afterEach(() => {
  vi.unstubAllGlobals();
});

function metadata(jwksPath: string, algorithms?: unknown): OidcMetadata {
  return {
    issuer,
    device_authorization_endpoint: `${issuer}/api/auth/oauth2/device`,
    token_endpoint: `${issuer}/api/auth/oauth2/token`,
    jwks_uri: `${issuer}${jwksPath}`,
    userinfo_endpoint: `${issuer}/api/auth/oauth2/userinfo`,
    ...(algorithms === undefined
      ? {}
      : { id_token_signing_alg_values_supported: algorithms }),
  };
}

async function signIdToken(alg: "ES256" | "EdDSA", jwksPath: string): Promise<string> {
  const { publicKey, privateKey } = await generateKeyPair(alg);
  const jwk = { ...(await exportJWK(publicKey)), kid: "test-key", alg, use: "sig" };
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async () =>
      Response.json({ keys: [jwk] }, { headers: { "content-type": "application/json" } }),
    ),
  );
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ name: "Teste" })
    .setProtectedHeader({ alg, kid: "test-key" })
    .setIssuer(issuer)
    .setAudience(clientId)
    .setSubject("user-1")
    .setIssuedAt(now)
    .setExpirationTime(now + 600)
    .sign(privateKey);
}

describe("CM ID ID Token signing algorithm", () => {
  it("accepts a valid ES256 ID Token verified through the JWKS", async () => {
    const token = await signIdToken("ES256", "/jwks-es256");
    const identity = await verifyIdToken(token, metadata("/jwks-es256", ["ES256"]), clientId);
    expect(identity.sub).toBe("user-1");
  });

  it("rejects an EdDSA ID Token even when its key is in the JWKS", async () => {
    const token = await signIdToken("EdDSA", "/jwks-eddsa");
    await expect(
      verifyIdToken(token, metadata("/jwks-eddsa", ["ES256"]), clientId),
    ).rejects.toThrow(/invalid ID Token/);
  });

  it("defaults to ES256 when discovery omits the algorithm list", () => {
    expect(resolveIdTokenAlgorithms(metadata("/jwks"))).toEqual(["ES256"]);
  });

  it("refuses discovery that does not advertise ES256", () => {
    expect(() => resolveIdTokenAlgorithms(metadata("/jwks", ["EdDSA"]))).toThrow(
      /does not advertise ES256/,
    );
    expect(() => resolveIdTokenAlgorithms(metadata("/jwks", "ES256"))).toThrow(
      /invalid ID Token signing algorithms/,
    );
  });
});
