import { link, unlink, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { readConfig } from "../core/config.js";
import { writeOutput } from "../core/output.js";
import { createApiClient } from "../integrations/api-sdk.js";
import { debug } from "../core/logger.js";
import { getCurrentLanguage } from "../core/i18n.js";
import { CliError } from "../core/errors.js";
import { API_COMMANDS, API_CONTRACT_VERSION } from "../generated/api-operations.js";
export { API_COMMANDS } from "../generated/api-operations.js";

function languageText(pt: string, en: string): string {
  return getCurrentLanguage() === "pt-BR" ? pt : en;
}

export type ApiQuery = Record<string, string | number | boolean>;

const API_OPERATION_BY_METHOD = new Map<string, (typeof API_COMMANDS)[number]>();
for (const operation of API_COMMANDS) {
  const key = `${operation.namespace}.${operation.method}`;
  if (API_OPERATION_BY_METHOD.has(key)) throw new Error(`Duplicate OpenAPI SDK operation: ${key}`);
  API_OPERATION_BY_METHOD.set(key, operation);
}

export function resolveApiMethod(client: unknown, namespace: string, method: string) {
  const operation = API_OPERATION_BY_METHOD.get(`${namespace}.${method}`);
  if (!operation) throw new CliError(`API operation is not present in the generated OpenAPI catalog: ${namespace}.${method}`, 2);
  return { operation, ...resolveMethod(client, namespace, method) };
}

export function splitApiParameters(namespace: string, method: string, values: ApiQuery): {
  query: ApiQuery;
  headers: Record<string, string>;
} {
  const operation = API_OPERATION_BY_METHOD.get(`${namespace}.${method}`);
  if (!operation) throw new CliError(`API operation is not present in the generated OpenAPI catalog: ${namespace}.${method}`, 2);
  const headerNames = new Map(operation.parameters
    .filter((parameter) => parameter.in === "header")
    .map((parameter) => [parameter.name.toLowerCase(), parameter.name]));
  const query: ApiQuery = {};
  const headers: Record<string, string> = {};
  for (const [key, value] of Object.entries(values)) {
    const headerName = headerNames.get(key.toLowerCase());
    if (headerName) headers[headerName] = String(value);
    else query[key] = value;
  }
  return { query, headers };
}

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
  if (typeof (client as { requestWithMetadata?: unknown }).requestWithMetadata !== "function") {
    throw new CliError("The installed @centralmacatuba/api SDK lacks requestWithMetadata pagination support. Update the SDK to the version matching the CLI contract.", 2);
  }
  for (const operation of API_COMMANDS) {
    try {
      resolveApiMethod(client, operation.namespace, operation.method);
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
  const { owner, callable } = resolveApiMethod(client, namespace, method);
  const split = splitApiParameters(namespace, method, query);
  if (namespace === "sos" && options.sosPermissionGranted) {
    split.headers["X-CM-SOS-PERMISSION"] = "granted";
  }
  const requestOptions = Object.keys(split.headers).length > 0 ? { headers: split.headers } : undefined;
  const request = Object.keys(split.query).length > 0 || requestOptions
    ? callable.call(owner, Object.keys(split.query).length > 0 ? split.query : undefined, requestOptions)
    : callable.call(owner);
  const result = await request;
  if (outputPath) {
    await writeExclusiveAtomic(outputPath, JSON.stringify(result, null, 2) + "\n");
    writeOutput(json ? { saved: outputPath } : languageText(`Resposta da API salva em ${outputPath}.`, `Saved API response to ${outputPath}.`), { json });
  } else {
    writeOutput(result, { json });
  }
  return result;
}

export type CalendarReturn = "blob" | "url";

/**
 * Normalizes calendario/gerar parameters (api-sdk#22): retorno only applies
 * to formato=pdf|png, defaults to blob (file download); retorno=url returns
 * JSON {ano, formato, url} with the public R2 URL and is invalid with
 * formato=json (the API answers 400).
 */
export function normalizeCalendarQuery(query: ApiQuery): ApiQuery {
  const formato = String(query.formato ?? "json");
  if (!["json", "pdf", "png"].includes(formato)) {
    throw new CliError(languageText("--format deve ser json, pdf ou png.", "--format must be json, pdf or png."), 2);
  }
  const retorno = query.retorno === undefined ? undefined : String(query.retorno);
  if (retorno !== undefined && retorno !== "blob" && retorno !== "url") {
    throw new CliError(languageText("--return deve ser blob ou url.", "--return must be blob or url."), 2);
  }
  const normalized: ApiQuery = { ...query, formato };
  if (formato === "json") {
    if (retorno === "url") {
      throw new CliError(languageText(
        "--return url só vale para --format pdf ou png; com --format json a API responde 400.",
        "--return url only applies to --format pdf or png; with --format json the API answers 400.",
      ), 2);
    }
    delete normalized.retorno;
    return normalized;
  }
  normalized.retorno = retorno ?? "blob";
  return normalized;
}

export async function apiCalendarGenerate(
  query: ApiQuery,
  outputPath: string | undefined,
  json = false,
): Promise<void> {
  debug("Calling public API resource: calendario.gerar");
  const normalized = normalizeCalendarQuery(query);
  const client = await getClient();
  const { owner, callable } = resolveApiMethod(client, "calendario", "gerar");
  const split = splitApiParameters("calendario", "gerar", normalized);
  const requestOptions = Object.keys(split.headers).length ? { headers: split.headers, timeoutMs: 60_000 } : { timeoutMs: 60_000 };
  const result = await callable.call(owner, split.query, requestOptions);
  if (normalized.retorno === "url") {
    const record = result && typeof result === "object" && !(result instanceof Blob)
      ? result as Record<string, unknown>
      : undefined;
    if (!record || typeof record.url !== "string" || record.url.length === 0) {
      throw new CliError(languageText(
        "A API não devolveu o JSON {ano, formato, url} esperado para retorno=url; nenhum arquivo foi gravado.",
        "The API did not return the expected {ano, formato, url} JSON for retorno=url; no file was written.",
      ), 1);
    }
  } else if (normalized.formato !== "json" && !(result instanceof Blob)) {
    throw new CliError(languageText(
      "A API devolveu JSON quando o arquivo binário (retorno=blob) era esperado; nenhum arquivo foi gravado.",
      "The API returned JSON when the binary file (retorno=blob) was expected; no file was written.",
    ), 1);
  }
  if (result instanceof Blob) {
    const format = String(normalized.formato ?? "pdf");
    const path = outputPath ?? `calendario-${normalized.ano ?? "atual"}.${format}`;
    await writeExclusiveAtomic(path, Buffer.from(await result.arrayBuffer()));
    const report = { saved: path, contentType: result.type, bytes: result.size };
    writeOutput(json ? report : languageText(`Arquivo de calendário salvo em ${path} (${result.size} bytes).`, `Saved calendar file to ${path} (${result.size} bytes).`), { json });
    return;
  }
  if (outputPath) {
    await writeExclusiveAtomic(outputPath, JSON.stringify(result, null, 2) + "\n");
    writeOutput(json ? { saved: outputPath } : languageText(`Resposta do calendário salva em ${outputPath}.`, `Saved calendar response to ${outputPath}.`), { json });
    return;
  }
  writeOutput(result, { json });
}


export interface ServicePageMetadata {
  readonly page: number;
  readonly perPage: number;
  readonly totalCount: number;
  readonly totalPages: number;
  readonly hasNext: boolean;
}

export function parseServicePageMetadata(headers: Headers, requestedPage: number, pageSize: number): ServicePageMetadata {
  const readInteger = (name: string, minimum: number): number => {
    const raw = headers.get(name);
    const value = raw === null ? Number.NaN : Number(raw);
    if (!Number.isSafeInteger(value) || value < minimum) {
      throw new CliError(`The services API returned invalid pagination metadata: ${name}.`, 1);
    }
    return value;
  };
  const page = readInteger("x-page", 1);
  const perPage = readInteger("x-per-page", 1);
  const totalCount = readInteger("x-total-count", 0);
  const totalPages = readInteger("x-total-pages", 0);
  const hasNextValue = headers.get("x-has-next-page")?.trim().toLowerCase();
  if (hasNextValue !== "true" && hasNextValue !== "false") {
    throw new CliError("The services API did not return a valid X-Has-Next-Page header.", 1);
  }
  const expectedPages = Math.ceil(totalCount / pageSize);
  if (page !== requestedPage || perPage !== pageSize || totalPages !== expectedPages ||
      (hasNextValue === "true") !== (page < totalPages)) {
    throw new CliError("The services API pagination metadata changed or does not match the requested page; export was aborted.", 1);
  }
  return { page, perPage, totalCount, totalPages, hasNext: hasNextValue === "true" };
}

export function hasNextServicePage(headers: Headers, receivedCount: number, pageSize: number): boolean {
  const explicit = headers.get("x-has-next-page")?.trim().toLowerCase();
  if (explicit === "true") return true;
  if (explicit === "false") return false;
  return receivedCount >= pageSize;
}

export async function apiServicesExport(outputPath: string, query: ApiQuery = {}, json = false): Promise<void> {
  const client = await getClient() as object & {
    requestWithMetadata: (
      endpoint: "/api/servicos/verificar",
      query: ApiQuery,
      options?: { timeoutMs?: number },
    ) => Promise<{ data: unknown; headers: Headers }>;
  };
  const operation = API_OPERATION_BY_METHOD.get("servicos.verificar");
  if (!operation) throw new CliError("The services verification operation is missing from the generated OpenAPI catalog.", 2);
  const endpoint = operation.path as "/api/servicos/verificar";
  const pageSize = 100;
  const maxPages = 100;
  const items: unknown[] = [];
  const seenItems = new Set<string>();
  let expectedCount: number | undefined;
  let expectedPages: number | undefined;
  for (let page = 1; page <= maxPages; page += 1) {
    const response = await client.requestWithMetadata(endpoint, {
      ...query,
      funcao: "tudo",
      page,
      limit: pageSize,
    }, { timeoutMs: 60_000 });
    if (!Array.isArray(response.data) || response.data.length > pageSize) {
      throw new CliError("The public services API returned an unexpected paginated response.", 1);
    }
    const metadata = parseServicePageMetadata(response.headers, page, pageSize);
    if (expectedCount === undefined) {
      expectedCount = metadata.totalCount;
      expectedPages = metadata.totalPages;
      if (metadata.totalPages > maxPages) {
        throw new CliError(`Service export exceeds the safety limit of ${maxPages} pages; no output file was written.`, 1);
      }
    } else if (metadata.totalCount !== expectedCount || metadata.totalPages !== expectedPages) {
      throw new CliError("The services catalog changed while pages were being fetched; export was aborted without writing a file.", 1);
    }
    const expectedItems = Math.min(pageSize, Math.max(0, metadata.totalCount - (page - 1) * pageSize));
    if (response.data.length !== expectedItems) {
      throw new CliError("The services API returned a page with an unexpected item count; export was aborted.", 1);
    }
    for (const item of response.data) {
      const record = item && typeof item === "object" ? item as Record<string, unknown> : undefined;
      const stableId = record && (typeof record.id === "string" || typeof record.id === "number")
        ? String(record.id)
        : record && typeof record.slug === "string" ? record.slug
          : JSON.stringify(item);
      if (seenItems.has(stableId)) {
        throw new CliError("The services API returned a duplicate item across pages; export was aborted.", 1);
      }
      seenItems.add(stableId);
    }
    items.push(...response.data);
    if (!metadata.hasNext) {
      if (items.length !== expectedCount) {
        throw new CliError("The services export count does not match the API's reported total; no output file was written.", 1);
      }
      await writeExclusiveAtomic(outputPath, JSON.stringify(items, null, 2) + "\n");
      const report = { saved: outputPath, count: items.length, pages: page };
      writeOutput(json ? report : languageText(`Exportados ${items.length} serviços em ${page} página(s) para ${outputPath}.`, `Exported ${items.length} services across ${page} page(s) to ${outputPath}.`), { json });
      return;
    }
  }
  throw new CliError(`Service export exceeded the safety limit of ${maxPages} pages; no output file was written.`, 1);
}

export function apiEndpoints(json = false): void {
  writeOutput(json ? API_COMMANDS : API_COMMANDS.map((item) => {
    const summary = [item.summary, item.description, item.operationId].map(String).find((value) => value.length > 0) ?? "";
    return `${item.command.padEnd(42)} ${item.httpMethod} ${item.path}\n  ${summary}`;
  }).join("\n"), { json });
}
