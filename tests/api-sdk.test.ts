import { describe, expect, it } from "vitest";
import { createApiClient } from "../src/integrations/api-sdk.js";
import { API_COMMANDS } from "../src/generated/api-operations.js";
import { resolveApiMethod } from "../src/commands/api.js";

describe("official API SDK adapter", () => {
  it("loads the bundled @centralmacatuba/api dependency", async () => {
    const client = await createApiClient() as Record<string, unknown>;
    expect(typeof client.requestWithMetadata).toBe("function");
    for (const operation of API_COMMANDS) {
      expect(() => resolveApiMethod(client, operation.namespace, operation.method)).not.toThrow();
    }
  });
});
