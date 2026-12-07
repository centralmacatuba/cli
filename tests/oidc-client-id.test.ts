import { describe, expect, it } from "vitest";
import type { StoredTokens } from "../src/auth/vault.js";
import { assertVaultMatchesProfile, DEFAULT_CLIENT_ID, resolveClientId } from "../src/auth/oidc.js";

describe("CM ID client ID resolution", () => {
  it("uses the predefined Central Macatuba CLI client by default", () => {
    expect(DEFAULT_CLIENT_ID).toBe("centralmacatuba-cli");
    expect(resolveClientId()).toBe("centralmacatuba-cli");
    expect(resolveClientId("")).toBe("centralmacatuba-cli");
    expect(resolveClientId("   ")).toBe("centralmacatuba-cli");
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
