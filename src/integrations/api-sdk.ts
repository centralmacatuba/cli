import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { CliError } from "../core/errors.js";

const SDK_PACKAGE = "@centralmacatuba/api";

function isMissingSdkPackage(error: unknown): boolean {
  if (!error || typeof error !== "object" || !("code" in error) ||
      !["ERR_MODULE_NOT_FOUND", "MODULE_NOT_FOUND"].includes((error as { code?: string }).code ?? "")) return false;
  const message = error instanceof Error ? error.message : "";
  return /Cannot find (?:package|module) ['"]@centralmacatuba\/api['"]/.test(message);
}

async function importGlobalSdk(globalRoot: string): Promise<unknown | undefined> {
  const packageDirectory = join(globalRoot, "@centralmacatuba", "api");
  let packageJson: Record<string, unknown>;
  try {
    packageJson = JSON.parse(await readFile(join(packageDirectory, "package.json"), "utf8")) as Record<string, unknown>;
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") return undefined;
    throw error;
  }
  const exports = packageJson.exports && typeof packageJson.exports === "object"
    ? packageJson.exports as Record<string, unknown>
    : {};
  const rootExport = exports["."] && typeof exports["."] === "object"
    ? exports["."] as Record<string, unknown>
    : {};
  const importExport = rootExport.import && typeof rootExport.import === "object"
    ? rootExport.import as Record<string, unknown>
    : {};
  const entry = (typeof rootExport.import === "string" ? rootExport.import : importExport.default) ??
    rootExport.default ?? packageJson.module ?? packageJson.main;
  if (typeof entry !== "string" || !entry.startsWith("./")) {
    throw new CliError("The globally installed @centralmacatuba/api package has no ESM entry point.", 2);
  }
  return import(pathToFileURL(resolve(packageDirectory, entry)).href);
}

async function loadApiSdk(): Promise<unknown> {
  try {
    return await import(SDK_PACKAGE);
  } catch (error) {
    if (!isMissingSdkPackage(error)) throw error;
  }

  try {
    const projectRequire = createRequire(resolve(process.cwd(), "package.json"));
    return await import(pathToFileURL(projectRequire.resolve(SDK_PACKAGE)).href);
  } catch (error) {
    if (!isMissingSdkPackage(error)) throw error;
  }

  for (const manager of ["npm", "pnpm"]) {
    const result = spawnSync(manager, ["root", "-g"], {
      encoding: "utf8",
      timeout: 5_000,
      shell: process.platform === "win32",
      stdio: ["ignore", "pipe", "ignore"],
    });
    if (result.status !== 0 || !result.stdout.trim()) continue;
    const loaded = await importGlobalSdk(result.stdout.trim());
    if (loaded) return loaded;
  }

  throw new CliError(
    "The public API SDK is not installed. Install @centralmacatuba/api in the current project or globally with the same package manager prefix as the CLI.",
    2,
  );
}

export async function createApiClient(baseUrl?: string): Promise<object> {
  const loaded = await loadApiSdk();
  if (!loaded || typeof loaded !== "object" ||
      !("CentralMacatubaSDK" in loaded) ||
      typeof (loaded as Record<string, unknown>).CentralMacatubaSDK !== "function") {
    throw new CliError("The installed public API SDK does not export a valid CentralMacatubaSDK constructor.", 2);
  }

  const Constructor = (loaded as { CentralMacatubaSDK: new (options?: { baseUrl?: string; timeoutMs?: number }) => object }).CentralMacatubaSDK;
  return new Constructor({ ...(baseUrl ? { baseUrl } : {}), timeoutMs: 60_000 });
}
