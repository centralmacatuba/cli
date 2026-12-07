import { describe, expect, it } from "vitest";
import { DEFAULT_CLIENT_ID, resolveClientId } from "../src/auth/oidc.js";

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
