import { describe, expect, it } from "vitest";
import type { StoredTokens } from "../src/auth/vault.js";
import { assertVaultMatchesProfile, DEFAULT_CLIENT_ID, resolveClientId, validateIssuerOrigin } from "../src/auth/oidc.js";

describe("CM ID client ID resolution", () => {
  it("uses the registered Central Macatuba CLI client by default", () => {
    expect(DEFAULT_CLIENT_ID).toBe("mBsfwLdpVGOtFgIKeRrAuTHhlGRzGgAN");
    expect(resolveClientId()).toBe("mBsfwLdpVGOtFgIKeRrAuTHhlGRzGgAN");
    expect(resolveClientId("")).toBe("mBsfwLdpVGOtFgIKeRrAuTHhlGRzGgAN");
    expect(resolveClientId("   ")).toBe("mBsfwLdpVGOtFgIKeRrAuTHhlGRzGgAN");
  });

  it("requires explicit trust before using a custom HTTPS issuer", () => {
    expect(validateIssuerOrigin("https://id.centralmacatuba.qzz.io")).toBe("https://id.centralmacatuba.qzz.io");
    expect(() => validateIssuerOrigin("https://issuer.example.invalid")).toThrow(/Custom CM ID issuers are disabled/);
    expect(validateIssuerOrigin("https://issuer.example.invalid", true)).toBe("https://issuer.example.invalid");
    expect(() => validateIssuerOrigin("http://issuer.example.invalid", true)).toThrow(/HTTPS origin/);
    expect(() => validateIssuerOrigin("https://issuer.example.invalid/path", true)).toThrow(/HTTPS origin/);
    expect(() => validateIssuerOrigin("https://user:pass@issuer.example.invalid", true)).toThrow(/HTTPS origin/);
    expect(() => validateIssuerOrigin("https://issuer.example.invalid/\u001b", true)).toThrow(/control characters/);
  });

  it("prefers a user-configured client ID and trims whitespace", () => {
    expect(resolveClientId("my-native-client")).toBe("my-native-client");
    expect(resolveClientId("  my-native-client  ")).toBe("my-native-client");
  });
});

describe("CM ID vault profile safety", () => {
  it("refuses logout under a different issuer or client without deleting the vault", () => {
    const stored = { issuer: "https://issuer-a.example", client_id: "client-a" } as StoredTokens;
    expect(() => assertVaultMatchesProfile(stored, "https://issuer-b.example", "client-a")).toThrow(/vault was preserved/);
    expect(() => assertVaultMatchesProfile(stored, "https://issuer-a.example", "client-b")).toThrow(/vault was preserved/);
    expect(() => assertVaultMatchesProfile(stored, "https://issuer-a.example", "client-a")).not.toThrow();
  });
});
