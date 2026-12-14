import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { ensureConfigFile, getConfigPath, isSensitiveConfigKey, getConfigValue, readConfig, setConfigValue, updateConfig, validateConfigFile, writeConfig } from "../src/core/config.js";
import { normalizeLanguage } from "../src/core/i18n.js";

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
    expect(config.language).toBe("pt-BR");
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

  it("stores the language globally, outside the active profile", async () => {
    const directory = await mkdtemp(join(tmpdir(), "cm-cli-"));
    temporaryDirectories.push(directory);
    const path = join(directory, "config.json");
    const config = setConfigValue(await readConfig(path), "language", "en");
    await writeConfig(config, path);
    const loaded = await readConfig(path);
    expect(loaded.language).toBe("en");
    expect(loaded.profiles.default).toEqual({});
  });

  it("normalizes supported language identifiers", () => {
    expect(normalizeLanguage("pt-BR")).toBe("pt-BR");
    expect(normalizeLanguage("pt")).toBe("pt-BR");
    expect(normalizeLanguage("en")).toBe("en");
    expect(normalizeLanguage("en-US")).toBe("en");
    expect(normalizeLanguage("fr")).toBeUndefined();
  });

  it("refuses to store secret-like keys", () => {
    expect(() => setConfigValue({ activeProfile: "default", profiles: { default: {} } }, "apiKey", "not-a-secret")).toThrow(/Secrets cannot be stored/);
  });

  it("uses an existing profile override without changing the stored file", async () => {
    const directory = await mkdtemp(join(tmpdir(), "cm-cli-"));
    temporaryDirectories.push(directory);
    const path = join(directory, "config.json");
    const original = {
      activeProfile: "default",
      profiles: { default: { "api.baseUrl": "https://default.example.invalid" }, staging: { "api.baseUrl": "https://staging.example.invalid" } },
    };
    await import("node:fs/promises").then(({ writeFile }) => writeFile(path, JSON.stringify(original), "utf8"));
    const previous = process.env.CM_PROFILE;
    process.env.CM_PROFILE = "staging";
    try {
      const config = await readConfig(path);
      expect(config.activeProfile).toBe("staging");
      expect(config.profiles.staging?.["api.baseUrl"]).toBe("https://staging.example.invalid");
      const updated = setConfigValue(config, "api.baseUrl", "https://updated-staging.example.invalid");
      await writeConfig(updated, path);
      const persisted = JSON.parse(await readFile(path, "utf8")) as { activeProfile: string; profiles: Record<string, Record<string, string>> };
      expect(persisted.activeProfile).toBe("default");
      expect(persisted.profiles.staging?.["api.baseUrl"]).toBe("https://updated-staging.example.invalid");
    } finally {
      if (previous === undefined) delete process.env.CM_PROFILE;
      else process.env.CM_PROFILE = previous;
    }
  });

  it("rejects unknown profile overrides", async () => {
    const directory = await mkdtemp(join(tmpdir(), "cm-cli-"));
    temporaryDirectories.push(directory);
    const path = join(directory, "config.json");
    await writeConfig({ activeProfile: "default", profiles: { default: {} } }, path);
    const previous = process.env.CM_PROFILE;
    process.env.CM_PROFILE = "missing";
    try {
      await expect(readConfig(path)).rejects.toThrow(/profile does not exist/i);
    } finally {
      if (previous === undefined) delete process.env.CM_PROFILE;
      else process.env.CM_PROFILE = previous;
    }
  });

  it("validates a missing file as valid defaults without creating it", async () => {
    const directory = await mkdtemp(join(tmpdir(), "cm-cli-"));
    temporaryDirectories.push(directory);
    const path = join(directory, "config.json");
    const report = await validateConfigFile(path);
    expect(report).toMatchObject({ exists: false, valid: true, profileCount: 1 });
  });

  it("creates a missing default config but never overwrites an existing file", async () => {
    const directory = await mkdtemp(join(tmpdir(), "cm-cli-"));
    temporaryDirectories.push(directory);
    const path = join(directory, "config.json");
    expect(await ensureConfigFile(path)).toBe(true);
    const created = JSON.parse(await readFile(path, "utf8")) as { activeProfile: string; language?: string; profiles: Record<string, Record<string, string>> };
    expect(created).toMatchObject({ activeProfile: "default", language: "pt-BR", profiles: { default: {} } });
    expect((await validateConfigFile(path)).valid).toBe(true);
    const userConfig = {
      activeProfile: "default",
      profiles: { default: { "api.baseUrl": "https://custom.example.invalid" } },
    };
    await writeFile(path, JSON.stringify(userConfig), "utf8");
    const before = await readFile(path, "utf8");
    expect(await ensureConfigFile(path)).toBe(false);
    expect(await readFile(path, "utf8")).toBe(before);
    expect((await readConfig(path)).profiles.default?.["api.baseUrl"]).toBe("https://custom.example.invalid");
  });

  it("creates a fresh configuration directory before acquiring the update lock", async () => {
    const directory = await mkdtemp(join(tmpdir(), "cm-config-lock-"));
    temporaryDirectories.push(directory);
    const path = join(directory, "nested", "config.json");
    const updated = await updateConfig((config) => setConfigValue(config, "api.baseUrl", "https://api.example.invalid"), true, path);
    expect(updated.profiles.default?.["api.baseUrl"]).toBe("https://api.example.invalid");
    expect(JSON.parse(await readFile(path, "utf8")).profiles.default["api.baseUrl"]).toBe("https://api.example.invalid");
  });

  it("reports malformed configuration files as invalid", async () => {
    const directory = await mkdtemp(join(tmpdir(), "cm-cli-"));
    temporaryDirectories.push(directory);
    const path = join(directory, "invalid.json");
    await import("node:fs/promises").then(({ writeFile }) => writeFile(path, "{ invalid", "utf8"));
    await expect(readConfig(path)).rejects.toThrow();
    expect((await validateConfigFile(path)).valid).toBe(false);
  });

  it("rejects array-shaped profile maps and profile values", async () => {
    const directory = await mkdtemp(join(tmpdir(), "cm-cli-"));
    temporaryDirectories.push(directory);
    const path = join(directory, "config.json");
    await writeFile(path, JSON.stringify({ activeProfile: "default", profiles: [] }), "utf8");
    expect((await validateConfigFile(path)).valid).toBe(false);
    await writeFile(path, JSON.stringify({ activeProfile: "default", profiles: { default: [] } }), "utf8");
    expect((await validateConfigFile(path)).valid).toBe(false);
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

  it("recognizes common credential key variants for redaction", () => {
    for (const key of ["authorization", "smtp.passphrase", "api.key", "access_token", "refreshToken", "jwt", "cookie", "session.cookie"]) {
      expect(isSensitiveConfigKey(key)).toBe(true);
    }
  });

  it("rejects secret-like configuration keys regardless of casing", () => {
    const config = { activeProfile: "default", profiles: { default: {} } };
    expect(() => setConfigValue(config, "oauth.refreshToken", "secret")).toThrow(/Secrets cannot be stored/);
    expect(() => setConfigValue(config, "SERVICE_CREDENTIAL", "secret")).toThrow(/Secrets cannot be stored/);
    expect(() => setConfigValue(config, "session.jwt", "secret")).toThrow(/Secrets cannot be stored/);
    expect(() => setConfigValue(config, "http.cookie", "secret")).toThrow(/Secrets cannot be stored/);
    expect(() => setConfigValue(config, "oauth.issuer", "https://issuer.example.invalid")).not.toThrow();
  });

  it("detects camelCase credentials and private-key configuration names", () => {
    for (const key of ["clientSecret", "smtpPassword", "oauthToken", "passwordHash", "id.privateKey", "signingKey", "apiKey"]) {
      expect(isSensitiveConfigKey(key)).toBe(true);
    }
    expect(isSensitiveConfigKey("oauth.issuer")).toBe(false);
  });

  it("stores prototype-looking configuration keys as own serializable properties", () => {
    const config = { activeProfile: "default", profiles: { default: {} } };
    setConfigValue(config, "__proto__", "literal-value");
    expect(Object.hasOwn(config.profiles.default!, "__proto__")).toBe(true);
    expect(getConfigValue(config, "__proto__")).toBe("literal-value");
    const roundTrip = JSON.parse(JSON.stringify(config)) as typeof config;
    expect(getConfigValue(roundTrip, "__proto__")).toBe("literal-value");
  });

  it("allows inherited object names as ordinary profile names", () => {
    const config = setConfigValue({ activeProfile: "default", profiles: { default: {} } }, "profile", "constructor");
    expect(config.activeProfile).toBe("constructor");
    expect(Object.hasOwn(config.profiles, "constructor")).toBe(true);
    expect(config.profiles.constructor).toEqual({});
  });

  it("serializes concurrent updates so distinct settings are not lost", async () => {
    const directory = await mkdtemp(join(tmpdir(), "cm-config-concurrent-"));
    temporaryDirectories.push(directory);
    const path = join(directory, "config.json");
    await Promise.all([
      updateConfig((config) => setConfigValue(config, "api.baseUrl", "https://api.example.invalid"), true, path),
      updateConfig((config) => setConfigValue(config, "api.region", "public"), true, path),
    ]);
    const persisted = await readConfig(path);
    expect(persisted.profiles.default).toMatchObject({
      "api.baseUrl": "https://api.example.invalid",
      "api.region": "public",
    });
  });

  it("switches to a named profile", () => {
    const config = setConfigValue({ activeProfile: "default", profiles: { default: {} } }, "profile", "staging");
    expect(config.activeProfile).toBe("staging");
    expect(config.profiles.staging).toEqual({});
  });
});
