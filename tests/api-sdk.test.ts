import { describe, expect, it } from "vitest";
import { createApiClient } from "../src/integrations/api-sdk.js";

describe("official API SDK adapter", () => {
  it("explains how to install the optional SDK when it is not available", async () => {
    await expect(createApiClient()).rejects.toThrow(/@centralmacatuba\/api/);
  });
});
