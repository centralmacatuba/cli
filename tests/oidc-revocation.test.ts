import { afterEach, describe, expect, it, vi } from "vitest";
import { revokeOAuthToken } from "../src/auth/oidc.js";

const issuerMetadata = {
  revocation_endpoint: "https://id.example.invalid/oauth/revoke",
} as Parameters<typeof revokeOAuthToken>[0];

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("CM ID token revocation", () => {
  it("revokes an access token with the correct token_type_hint", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await revokeOAuthToken(issuerMetadata, "cli-client", "access-token", "access_token");

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toBe(issuerMetadata.revocation_endpoint);
    expect(init?.redirect).toBe("error");
    const body = new URLSearchParams(String(init?.body));
    expect(body.get("token")).toBe("access-token");
    expect(body.get("token_type_hint")).toBe("access_token");
    expect(body.get("client_id")).toBe("cli-client");
  });

  it("preserves the local session when the issuer has no revocation endpoint", async () => {
    const metadataWithoutRevocation = {
      issuer: "https://id.example.invalid",
      token_endpoint: "https://id.example.invalid/oauth/token",
      jwks_uri: "https://id.example.invalid/.well-known/jwks.json",
      userinfo_endpoint: "https://id.example.invalid/oauth/userinfo",
    } as Parameters<typeof revokeOAuthToken>[0];
    await expect(revokeOAuthToken(metadataWithoutRevocation, "cli-client", "refresh-token", "refresh_token"))
      .rejects.toThrow(/does not publish a revocation endpoint/);
  });

  it("reports unsuccessful revocation responses so logout can retain the pending vault", async () => {
    vi.stubGlobal("fetch", vi.fn<typeof fetch>(async () => new Response(null, { status: 503 })));
    await expect(revokeOAuthToken(issuerMetadata, "cli-client", "refresh-token", "refresh_token"))
      .rejects.toThrow(/revocation failed with HTTP 503/);
  });
});
