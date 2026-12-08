import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { access, link, mkdir, readFile, rename, writeFile, unlink, rmdir, stat } from "node:fs/promises";
import { randomUUID } from "node:crypto";

export interface CliConfig {
  activeProfile: string;
  language?: "pt-BR" | "en";
  profiles: Record<string, Record<string, string>>;
}

const DEFAULT_CONFIG: CliConfig = {
  activeProfile: "default",
  language: "pt-BR",
  profiles: {
    default: {},
  },
};

const SECRET_KEY_PATTERN = /(?:^|[^a-z0-9])(token|refreshtoken|accesstoken|idtoken|key|jwt|secret|password|passphrase|authorization|authentication|auth|cookie|credential|apikey|accesskey|privatekey|signingkey)(?:$|[^a-z0-9])/i;

function normalizeConfigKey(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1 $2")
    .replace(/[._-]+/g, " ")
    .toLowerCase()
    .trim();
}

export function getConfigPath(env: NodeJS.ProcessEnv = process.env): string {
  const root = env.XDG_CONFIG_HOME?.trim() || join(homedir(), ".config");
  return join(root, "centralmacatuba", "config.json");
}


export type ConfigValidationReport = {
  path: string;
  exists: boolean;
  valid: boolean;
  activeProfile?: string;
  profileCount: number;
  issues: string[];
};

/** Validate the stored file itself, without applying environment profile overrides. */
export async function validateConfigFile(path = getConfigPath()): Promise<ConfigValidationReport> {
  try {
    const raw = await readFile(path, "utf8");
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return { path, exists: true, valid: false, profileCount: 0, issues: ["JSON inválido."] };
    }
    if (!isCliConfig(parsed)) {
      return { path, exists: true, valid: false, profileCount: 0, issues: ["Estrutura inválida, perfil ativo inexistente ou chave sensível encontrada."] };
    }
    const sensitiveValues = Object.entries(parsed.profiles).flatMap(([profile, values]) =>
      Object.entries(values).filter(([, value]) => isSensitiveConfigValue(value))
        .map(([key]) => \`Potential secret value in profile "\${profile}" at key "\${key}".\`));
    return {
      path, exists: true, valid: sensitiveValues.length === 0, activeProfile: parsed.activeProfile,
      profileCount: Object.keys(parsed.profiles).length, issues: sensitiveValues,
    };
  } catch (error) {
    if (isNodeError(error) && error.code === "ENOENT") {
      return { path, exists: false, valid: true, activeProfile: "default", profileCount: 1, issues: [] };
    }
    return {
      path, exists: true, valid: false, profileCount: 0,
      issues: [error instanceof Error ? error.message : "Não foi possível ler o arquivo."],
    };
  }
}

/** Create the default config only when no file exists; serialize with all config writers. */
export async function ensureConfigFile(path = getConfigPath()): Promise<boolean> {
  await mkdir(dirname(path), { recursive: true, mode: 0o700 });
  const lockPath = `${path}.lock`;
  const deadline = Date.now() + 10_000;
  let acquired = false;
  while (!acquired) {
    try {
      await mkdir(lockPath, { mode: 0o700 });
      acquired = true;
    } catch (error) {
      if (!isNodeError(error) || error.code !== "EEXIST") throw error;
      try {
        const lock = await stat(lockPath);
        // Avoid a stat/rmdir race that could remove a replacement owner's lock.
        if (Date.now() - lock.mtimeMs > 30_000 && Date.now() >= deadline) {
          throw new Error("The configuration lock is stale; remove it manually after confirming no CLI process is using it.");
        }
      } catch (statError) {
        if (isNodeError(statError) && statError.code === "ENOENT") continue;
        throw statError;
      }
      if (Date.now() >= deadline) throw new Error("Timed out waiting for the configuration lock.");
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }
  try {
    try {
      await access(path);
      return false;
    } catch (error) {
      if (!isNodeError(error) || error.code !== "ENOENT") throw error;
    }
    const temporaryPath = `${path}.${process.pid}.${randomUUID()}.init.tmp`;
    try {
      await writeFile(temporaryPath, `${JSON.stringify(DEFAULT_CONFIG, null, 2)}\n`, {
        encoding: "utf8", mode: 0o600, flag: "wx",
      });
      try {
        await link(temporaryPath, path);
        return true;
      } catch (error) {
        if (isNodeError(error) && error.code === "EEXIST") return false;
        throw error;
      }
    } finally {
      await unlink(temporaryPath).catch(() => undefined);
    }
  } finally {
    await rmdir(lockPath).catch(() => undefined);
  }
}

export function isSensitiveConfigKey(key: string): boolean {
  return SECRET_KEY_PATTERN.test(normalizeConfigKey(key));
}

export function isSensitiveConfigValue(value: string): boolean {
  const candidate = value.trim();
  if (!candidate) return false;
  if (/^(?:bearer|basic)\s+\S+/i.test(candidate) ||
      /-----BEGIN [A-Z ]*PRIVATE KEY-----/i.test(candidate) ||
      /(?:gh[pousr]_|github_pat_|npm_[A-Za-z0-9_-]{10,}|xox[baprs]-|sk-[A-Za-z0-9_-]{16,})/.test(candidate) ||
      /^[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}$/.test(candidate) ||
      /(?:access|refresh|id)[_-]?token\s*[:=]\s*\S+/i.test(candidate)) return true;
  try {
    const parsed = new URL(candidate);
    if (parsed.username || parsed.password) return true;
    for (const key of parsed.searchParams.keys()) {
      if (/(?:token|secret|password|passwd|api.?key|access.?key|credential|authorization|auth|signature|private.?key)/i.test(key)) return true;
    }
  } catch {
    if (/[?&](?:token|access_token|refresh_token|api_key|secret|password|credential|authorization)=/i.test(candidate)) return true;
  }
  return false;
}

export async function readConfig(path = getConfigPath()): Promise<CliConfig> {
  try {
    const raw = await readFile(path, "utf8");
    const parsed: unknown = JSON.parse(raw);
    if (!isCliConfig(parsed)) {
      throw new Error("The configuration file has an invalid structure.");
    }
    return applyProfileOverride(parsed);
  } catch (error) {
    if (isNodeError(error) && error.code === "ENOENT") return applyProfileOverride(structuredClone(DEFAULT_CONFIG));
    throw error;
  }
}

export async function writeConfig(
  config: CliConfig,
  path = getConfigPath(),
  preserveStoredActiveProfile = true,
): Promise<void> {
  if (!isCliConfig(config)) throw new Error("Refusing to write an invalid configuration.");
  let configToWrite = config;
  if (preserveStoredActiveProfile && process.env.CM_PROFILE) {
    try {
      const stored: unknown = JSON.parse(await readFile(path, "utf8"));
      if (isCliConfig(stored)) configToWrite = { ...config, activeProfile: stored.activeProfile };
    } catch (error) {
      if (!(isNodeError(error) && error.code === "ENOENT")) throw error;
    }
  }
  await mkdir(dirname(path), { recursive: true, mode: 0o700 });
  const temporaryPath = `${path}.${process.pid}.tmp`;
  await writeFile(temporaryPath, `${JSON.stringify(configToWrite, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });
  await rename(temporaryPath, path);
}

export async function updateConfig(
  mutate: (config: CliConfig) => CliConfig | Promise<CliConfig>,
  preserveStoredActiveProfile = true,
  path = getConfigPath(),
): Promise<CliConfig> {
  await mkdir(dirname(path), { recursive: true, mode: 0o700 });
  const lockPath = `${path}.lock`;
  const deadline = Date.now() + 10_000;
  let acquired = false;
  while (!acquired) {
    try {
      await mkdir(lockPath, { mode: 0o700 });
      acquired = true;
    } catch (error) {
      if (!isNodeError(error) || error.code !== "EEXIST") throw error;
      try {
        const lock = await stat(lockPath);
        // Never steal stale locks: checking and removing are not atomic.
        if (Date.now() - lock.mtimeMs > 30_000 && Date.now() >= deadline) {
          throw new Error("The configuration lock is stale; remove it manually after confirming no CLI process is using it.");
        }
      } catch (statError) {
        if (isNodeError(statError) && statError.code === "ENOENT") continue;
        throw statError;
      }
      if (Date.now() >= deadline) throw new Error("Timed out waiting for the configuration lock.");
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }
  try {
    const latest = await readConfig(path);
    const updated = await mutate(latest);
    await writeConfig(updated, path, preserveStoredActiveProfile);
    return updated;
  } finally {
    await rmdir(lockPath).catch(() => undefined);
  }
}

export function getConfigValue(config: CliConfig, key: string): string | undefined {
  if (key === "profile") return config.activeProfile;
  if (key === "language") return config.language ?? "pt-BR";
  const profile = config.profiles[config.activeProfile];
  return profile && Object.hasOwn(profile, key) ? profile[key] : undefined;
}

export function setConfigValue(config: CliConfig, key: string, value: string): CliConfig {
  if (!key.trim()) throw new Error("Configuration key cannot be empty.");
  if (isSensitiveConfigKey(key) || isSensitiveConfigValue(value)) {
    throw new Error("Secrets cannot be stored in the CLI configuration. Use a secure credential store.");
  }
  if (key === "language") {
    if (value !== "pt-BR" && value !== "en") throw new Error("Language must be pt-BR or en.");
    config.language = value;
    return config;
  }
  if (key === "profile") {
    if (!/^[a-zA-Z0-9_-]+$/.test(value)) throw new Error("Profile names may contain only letters, numbers, underscores and hyphens.");
    if (!Object.hasOwn(config.profiles, value)) Object.defineProperty(config.profiles, value, { value: {}, enumerable: true, configurable: true, writable: true });
    config.activeProfile = value;
    return config;
  }
  if (!Object.hasOwn(config.profiles, config.activeProfile)) Object.defineProperty(config.profiles, config.activeProfile, { value: {}, enumerable: true, configurable: true, writable: true });
  Object.defineProperty(config.profiles[config.activeProfile]!, key, { value, enumerable: true, configurable: true, writable: true });
  return config;
}

function isCliConfig(value: unknown): value is CliConfig {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Partial<CliConfig>;
  if (typeof candidate.activeProfile !== "string" || !candidate.profiles
    || typeof candidate.profiles !== "object" || Array.isArray(candidate.profiles)) return false;
  if (candidate.language !== undefined && candidate.language !== "pt-BR" && candidate.language !== "en") return false;
  const profiles = candidate.profiles as Record<string, unknown>;
  return Object.values(profiles).every((profile) =>
    Boolean(profile) &&
    typeof profile === "object" && !Array.isArray(profile) &&
    Object.entries(profile as Record<string, unknown>).every(([key, entry]) =>
      typeof entry === "string" && !isSensitiveConfigKey(key),
    ),
  ) && Object.hasOwn(profiles, candidate.activeProfile);
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error;
}

function applyProfileOverride(config: CliConfig): CliConfig {
  const profile = process.env.CM_PROFILE?.trim();
  if (!profile) return config;
  if (!Object.hasOwn(config.profiles, profile)) {
    throw new Error(`Configuration profile does not exist: ${profile}. Create it with "centralmacatuba config set profile ${profile}".`);
  }
  return { ...config, activeProfile: profile };
}
