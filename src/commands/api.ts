import { link, unlink, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { readConfig } from "../core/config.js";
import { writeOutput } from "../core/output.js";
import { createApiClient } from "../integrations/api-sdk.js";
import { debug } from "../core/logger.js";
import { CliError } from "../core/errors.js";
import { API_COMMANDS, API_CONTRACT_VERSION } from "../generated/api-operations.js";
import { getCurrentLanguage } from "../core/i18n.js";
export { API_COMMANDS } from "../generated/api-operations.js";

export type ApiQuery = Record<string, string | number | boolean>;

async function writeExclusiveAtomic(path: string, data: string | Uint8Array): Promise<void> {
  const temporary = `${path}.${process.pid}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporary, data, { flag: "wx", mode: 0o600 });
    await link(temporary, path);
  } finally {
    await unlink(temporary).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== "ENOENT") throw error;
    });
  }
}

async function getClient() {
  const config = await readConfig();
  const baseUrl = config.profiles[config.activeProfile]?.["api.baseUrl"];
  const client = await createApiClient(baseUrl);
  for (const operation of API_COMMANDS) {
    try {
      resolveMethod(client, operation.namespace, operation.method);
    } catch {
      throw new CliError(`Installed @centralmacatuba/api does not implement OpenAPI operation ${operation.operationId} (${operation.namespace}.${operation.method}). Update the SDK to a version matching contract ${API_CONTRACT_VERSION}.`, 2);
    }
  }
  return client;
}

export function resolveMethod(client: unknown, namespace: string, method: string) {
  const segments = [...namespace.split("."), method];
  const forbidden = new Set(["__proto__", "prototype", "constructor"]);
  if (!namespace || segments.some((segment) => !/^[A-Za-z][A-Za-z0-9_]*$/.test(segment) || forbidden.has(segment))) {
    throw new Error("Invalid API namespace or method.");
  }
  let current: unknown = client;
  for (const segment of namespace.split(".")) {
    if (!current || typeof current !== "object" || !Object.hasOwn(current, segment)) {
      throw new Error(`Unknown API namespace: ${namespace}`);
    }
    current = (current as Record<string, unknown>)[segment];
  }
  if (!current || typeof current !== "object" || !Object.hasOwn(current, method)) {
    throw new Error(`Unknown API namespace or method: ${namespace}.${method}`);
  }
  const callable = (current as Record<string, unknown>)[method];
  if (typeof callable !== "function") throw new Error(`Unknown API method: ${namespace}.${method}`);
  return { owner: current, callable: callable as (...args: unknown[]) => Promise<unknown> };
}

export async function apiRequest(
  namespace: string,
  method: string,
  query: ApiQuery = {},
  json = false,
  options: { sosPermissionGranted?: boolean } = {},
  outputPath?: string,
): Promise<unknown> {
  debug(`Calling public API resource: ${namespace}.${method}`);
  const client = await getClient();
  const { owner, callable } = resolveMethod(client, namespace, method);
  const requestOptions = namespace === "sos" && options.sosPermissionGranted
    ? { headers: { "X-CM-SOS-PERMISSION": "granted" } }
    : undefined;
  const request = Object.keys(query).length > 0 || requestOptions
    ? callable.call(owner, Object.keys(query).length > 0 ? query : undefined, requestOptions)
    : callable.call(owner);
  const result = await request;
  if (outputPath) {
    await writeExclusiveAtomic(outputPath, JSON.stringify(result, null, 2) + "\n");
    writeOutput({ saved: outputPath }, { json: true });
  } else {
    writeOutput(result, { json });
  }
  return result;
}

export async function apiCalendarGenerate(
  query: ApiQuery,
  outputPath: string | undefined,
  json = false,
): Promise<void> {
  debug("Calling public API resource: calendario.gerar");
  const client = await getClient();
  const { owner, callable } = resolveMethod(client, "calendario", "gerar");
  const result = await callable.call(owner, query, { timeoutMs: 60_000 });
  if (result instanceof Blob) {
    const format = String(query.formato ?? "pdf");
    const path = outputPath ?? `calendario-${query.ano ?? "atual"}.${format}`;
    await writeExclusiveAtomic(path, Buffer.from(await result.arrayBuffer()));
    writeOutput({ saved: path, contentType: result.type, bytes: result.size }, { json: true });
    return;
  }
  if (outputPath) {
    await writeExclusiveAtomic(outputPath, JSON.stringify(result, null, 2) + "\n");
    writeOutput({ saved: outputPath }, { json: true });
    return;
  }
  writeOutput(result, { json });
}


export async function apiServicesExport(outputPath: string, query: ApiQuery = {}): Promise<void> {
  const client = await getClient();
  const { owner, callable } = resolveMethod(client, "servicos", "verificar");
  const pageSize = 100;
  const maxPages = 100;
  const items: unknown[] = [];
  for (let page = 1; page <= maxPages; page += 1) {
    const result = await callable.call(owner, {
      funcao: "tudo",
      ...query,
      page,
      limit: pageSize,
    }, { timeoutMs: 60_000 });
    if (!Array.isArray(result)) throw new CliError("The public services API returned an unexpected paginated response.", 1);
    items.push(...result);
    if (result.length < pageSize) {
      await writeExclusiveAtomic(outputPath, JSON.stringify(items, null, 2) + "\\n");
      writeOutput({ saved: outputPath, count: items.length, pages: page }, { json: true });
      return;
    }
  }
  throw new CliError(`Service export exceeded the safety limit of ${maxPages} pages; no output file was written.`, 1);
}

export function apiEndpoints(json = false): void {
  writeOutput(json ? API_COMMANDS : API_COMMANDS.map((item) => {
    const summary = item.summary || item.description || item.operationId;
    return `${item.command.padEnd(42)} ${item.httpMethod} ${item.path}\\n  ${summary}`;
  }).join("\\n"), { json });
}
