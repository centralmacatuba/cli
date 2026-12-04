import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { getConfigPath, readConfig, setConfigValue, writeConfig } from "../src/core/config.js";

const temporaryDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(temporaryDirectories.splice(0).map((path) => rm(path, { recursive: true, force: true })));
});

describe("CLI configuration", () => {
  it("uses XDG_CONFIG_HOME when provided", () => {
    expect(getConfigPath({ XDG_CONFIG_HOME: "/tmp/cm-config" })).toBe("/tmp/cm-config/centralmacatuba/config.json");
  });

  it("returns defaults when the file does not exist", async () => {
    const directory = await mkdtemp(join(tmpdir(), "cm-cli-"));
    temporaryDirectories.push(directory);
    const config = await readConfig(join(directory, "missing.json"));
    expect(config.activeProfile).toBe("default");
    expect(config.profiles.default).toEqual({});
  });

  it("writes and reads profile-scoped values", async () => {
    const directory = await mkdtemp(join(tmpdir(), "cm-cli-"));
    temporaryDirectories.push(directory);
    const path = join(directory, "config.json");
    const config = setConfigValue(await readConfig(path), "api.baseUrl", "https://api.example.invalid");
    await writeConfig(config, path);
    expect((await readConfig(path)).profiles.default?.["api.baseUrl"]).toBe("https://api.example.invalid");
    expect(JSON.parse(await readFile(path, "utf8")).activeProfile).toBe("default");
  });

  it("refuses to store secret-like keys", () => {
    expect(() => setConfigValue({ activeProfile: "default", profiles: { default: {} } }, "apiKey", "not-a-secret")).toThrow(/Secrets cannot be stored/);
  });

  it("rejects malformed configuration files", async () => {
    const directory = await mkdtemp(join(tmpdir(), "cm-cli-"));
    temporaryDirectories.push(directory);
    const path = join(directory, "invalid.json");
    await import("node:fs/promises").then(({ writeFile }) => writeFile(path, "{ invalid", "utf8"));
    await expect(readConfig(path)).rejects.toThrow();
  });

  it("rejects secret values found in manually edited configuration files", async () => {
    const directory = await mkdtemp(join(tmpdir(), "cm-cli-"));
    temporaryDirectories.push(directory);
    const path = join(directory, "config.json");
    await import("node:fs/promises").then(({ writeFile }) =>
      writeFile(path, JSON.stringify({
        activeProfile: "default",
        profiles: { default: { apiKey: "should-not-be-readable" } },
      }), "utf8"),
    );
    await expect(readConfig(path)).rejects.toThrow(/invalid structure/i);
  });

  it("rejects secret-like configuration keys regardless of casing", () => {
    const config = { activeProfile: "default", profiles: { default: {} } };
    expect(() => setConfigValue(config, "oauth.refreshToken", "secret")).toThrow(/Secrets cannot be stored/);
    expect(() => setConfigValue(config, "SERVICE_CREDENTIAL", "secret")).toThrow(/Secrets cannot be stored/);
  });

  it("switches to a named profile", () => {
    const config = setConfigValue({ activeProfile: "default", profiles: { default: {} } }, "profile", "staging");
    expect(config.activeProfile).toBe("staging");
    expect(config.profiles.staging).toEqual({});
  });
});
