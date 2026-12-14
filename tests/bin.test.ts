import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

describe("published command names", () => {
  it("exposes the canonical executable and cm as the same entry point", async () => {
    const packageJson = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8")) as {
      bin: Record<string, string>;
    };
    expect(packageJson.bin.centralmacatuba).toBe("./dist/index.js");
    expect(packageJson.bin.cm).toBe(packageJson.bin.centralmacatuba);
  });
});
