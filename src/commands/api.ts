import { link, unlink, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { readConfig } from "../core/config.js";
import { writeOutput } from "../core/output.js";
import { createApiClient } from "../integrations/api-sdk.js";
import { debug } from "../core/logger.js";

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
  return createApiClient(baseUrl);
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
  const result = await new Promise<unknown>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("API request timed out after 60 seconds.")), 60_000);
    request.then((value) => { clearTimeout(timer); resolve(value); }, (error) => { clearTimeout(timer); reject(error); });
  });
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
  const result = await client.calendario.gerar(query);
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

export const API_COMMANDS = [
  { namespace: "health", method: "verificar", path: "/", command: "health verify" },
  { namespace: "avisos", method: "verificar", path: "/api/avisos/verificar", command: "avisos verify" },
  { namespace: "calendario", method: "verificar", path: "/api/calendario/verificar", command: "calendario verify" },
  { namespace: "calendario", method: "gerar", path: "/api/calendario/gerar", command: "calendario generate" },
  { namespace: "dominios", method: "verificar", path: "/api/dominios/verificar", command: "dominios verify" },
  { namespace: "informacoes", method: "pesquisar", path: "/api/informacoes/pesquisar", command: "informacoes search" },
  { namespace: "informacoes", method: "verificar", path: "/api/informacoes/verificar", command: "informacoes verify" },
  { namespace: "jornal", method: "pesquisar", path: "/api/jornal/pesquisar", command: "jornal search" },
  { namespace: "jornal", method: "verificar", path: "/api/jornal/verificar", command: "jornal verify" },
  { namespace: "links", method: "pesquisar", path: "/api/links/pesquisar", command: "links search" },
  { namespace: "links", method: "verificar", path: "/api/links/verificar", command: "links verify" },
  { namespace: "mapa", method: "pesquisar", path: "/api/mapa/pesquisar", command: "mapa search" },
  { namespace: "mapa", method: "verificar", path: "/api/mapa/verificar", command: "mapa verify" },
  { namespace: "novidades", method: "pesquisar", path: "/api/novidades/pesquisar", command: "novidades search" },
  { namespace: "novidades", method: "verificar", path: "/api/novidades/verificar", command: "novidades verify" },
  { namespace: "paginas", method: "pesquisar", path: "/api/paginas/pesquisar", command: "paginas search" },
  { namespace: "paginas", method: "verificar", path: "/api/paginas/verificar", command: "paginas verify" },
  { namespace: "redicionador", method: "verificar", path: "/api/redicionador/verificar", command: "redicionador verify" },
  { namespace: "servicos", method: "pesquisar", path: "/api/servicos/pesquisar", command: "servicos search" },
  { namespace: "servicos", method: "verificar", path: "/api/servicos/verificar", command: "servicos verify" },
  { namespace: "servicos.cursos", method: "pesquisar", path: "/api/servicos/cursos/pesquisar", command: "servicos cursos search" },
  { namespace: "servicos.cursos", method: "verificar", path: "/api/servicos/cursos/verificar", command: "servicos cursos verify" },
  { namespace: "servicos.docs", method: "pesquisar", path: "/api/servicos/docs/pesquisar", command: "servicos docs search" },
  { namespace: "servicos.docs", method: "verificar", path: "/api/servicos/docs/verificar", command: "servicos docs verify" },
  { namespace: "servicos.jogos", method: "pesquisar", path: "/api/servicos/jogos/pesquisar", command: "servicos jogos search" },
  { namespace: "servicos.jogos", method: "verificar", path: "/api/servicos/jogos/verificar", command: "servicos jogos verify" },
  { namespace: "servicos.streaming", method: "pesquisar", path: "/api/servicos/streaming/pesquisar", command: "servicos streaming search" },
  { namespace: "servicos.streaming", method: "verificar", path: "/api/servicos/streaming/verificar", command: "servicos streaming verify" },
  { namespace: "servicos.streaming.live", method: "verificar", path: "/api/servicos/streaming/live/verificar", command: "servicos streaming live verify" },
  { namespace: "sos", method: "listarAlertas", path: "/api/sos/listar_alertas", command: "sos list-alerts" },
  { namespace: "tempo", method: "verificar", path: "/api/tempo/verificar", command: "tempo verify" },
] as const;

export function apiEndpoints(json = false): void {
  writeOutput(API_COMMANDS, { json });
}
