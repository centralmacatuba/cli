import { Command } from "commander";
import { writeOutput } from "../core/output.js";
import { getCurrentLanguage } from "../core/i18n.js";
import { CliError } from "../core/errors.js";
import { completeP2PRelayServices as completeRelays, fetchMonitorServices, selectP2PRelayServices, unknownP2PRelayServices } from "../integrations/public-status.js";

const NETWORK_BASE = "https://network.mcraft.centralmacatuba.qzz.io";
const MAPS_CATALOG = "https://mcraft.r2.centralmacatuba.qzz.io/catalog.json";
const MODS_CATALOG = "https://mods.mcraft.centralmacatuba.qzz.io/catalog.json";

type CatalogEntry = Record<string, unknown> & { id: string; title: string };

const MCRAFT_RESPONSE_MAX_BYTES = 2 * 1024 * 1024;

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: { accept: "application/json" },
    redirect: "error",
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new CliError(`A integração Mcraft respondeu HTTP ${response.status} (${new URL(url).hostname}).`, 1);
  const declaredLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > MCRAFT_RESPONSE_MAX_BYTES) {
    throw new CliError("A resposta Mcraft excedeu o limite de segurança de 2 MiB.", 1);
  }
  if (!response.body) throw new CliError("A integração Mcraft retornou uma resposta vazia.", 1);
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MCRAFT_RESPONSE_MAX_BYTES) {
        await reader.cancel();
        throw new CliError("A resposta Mcraft excedeu o limite de segurança de 2 MiB.", 1);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  try { return JSON.parse(new TextDecoder().decode(bytes)) as T; }
  catch { throw new CliError("A integração Mcraft retornou JSON inválido.", 1); }
}


type NetworkQueryOptions = { limit: string; q?: string; software?: string; availableOnly?: boolean; cursor?: string };

export function buildNetworkQuery(options: NetworkQueryOptions): URLSearchParams {
  const parsedLimit = Number.parseInt(options.limit, 10);
  const params = new URLSearchParams({ limit: String(Number.isFinite(parsedLimit) ? Math.max(1, Math.min(100, parsedLimit)) : 20) });
  if (options.q?.trim()) params.set("q", options.q.trim());
  if (options.software) params.set("software", options.software);
  if (options.availableOnly) params.set("available_only", "true");
  if (options.cursor) params.set("cursor", options.cursor);
  return params;
}

async function fetchNetworkProxies(options: NetworkQueryOptions): Promise<Record<string, unknown>> {
  return getJson<Record<string, unknown>>(`${NETWORK_BASE}/v1/proxies?${buildNetworkQuery(options)}`);
}

const EXPECTED_P2P_RELAY_IDS = ["mcraft-p2p", "mcraft-p2p-peerjs", "eaglercraft-relay", "eaglercraft-wisp"] as const;

export function completeP2PRelayServices(services: ReturnType<typeof selectP2PRelayServices>, reason: string) {
  return completeRelays(services, reason);
}
port { Command } from "commander";
import { writeOutput } from "../core/output.js";
import { getCurrentLanguage } from "../core/i18n.js";
import { CliError } from "../core/errors.js";
import { completeP2PRelayServices as completeRelays, fetchMonitorServices, selectP2PRelayServices, unknownP2PRelayServices } from "../integrations/public-status.js";

const NETWORK_BASE = "https://network.mcraft.centralmacatuba.qzz.io";
const MAPS_CATALOG = "https://mcraft.r2.centralmacatuba.qzz.io/catalog.json";
const MODS_CATALOG = "https://mods.mcraft.centralmacatuba.qzz.io/catalog.json";

type CatalogEntry = Record<string, unknown> & { id: string; title: string };

const MCRAFT_RESPONSE_MAX_BYTES = 2 * 1024 * 1024;

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: { accept: "application/json" },
    redirect: "error",
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new CliError(`A integração Mcraft respondeu HTTP ${response.status} (${new URL(url).hostname}).`, 1);
  const declaredLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > MCRAFT_RESPONSE_MAX_BYTES) {
    throw new CliError("A resposta Mcraft excedeu o limite de segurança de 2 MiB.", 1);
  }
  if (!response.body) throw new CliError("A integração Mcraft retornou uma resposta vazia.", 1);
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MCRAFT_RESPONSE_MAX_BYTES) {
        await reader.cancel();
        throw new CliError("A resposta Mcraft excedeu o limite de segurança de 2 MiB.", 1);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  try { return JSON.parse(new TextDecoder().decode(bytes)) as T; }
  catch { throw new CliError("A integração Mcraft retornou JSON inválido.", 1); }
}


type NetworkQueryOptions = { limit: string; q?: string; software?: string; availableOnly?: boolean; cursor?: string };

export function buildNetworkQuery(options: NetworkQueryOptions): URLSearchParams {
  const parsedLimit = Number.parseInt(options.limit, 10);
  const params = new URLSearchParams({ limit: String(Number.isFinite(parsedLimit) ? Math.max(1, Math.min(100, parsedLimit)) : 20) });
  if (options.q?.trim()) params.set("q", options.q.trim());
  if (options.software) params.set("software", options.software);
  if (options.availableOnly) params.set("available_only", "true");
  if (options.cursor) params.set("cursor", options.cursor);
  return params;
}

async function fetchNetworkProxies(options: NetworkQueryOptions): Promise<Record<string, unknown>> {
  return getJson<Record<string, unknown>>(`${NETWORK_BASE}/v1/proxies?${buildNetworkQuery(options)}`);
}

const EXPECTED_P2P_RELAY_IDS = ["mcraft-p2p", "mcraft-p2p-peerjs", "eaglercraft-relay", "eaglercraft-wisp"] as const;

export function completeP2PRelayServices(services: ReturnType<typeof selectP2PRelayServices>, reason: string) {
  const byId = new Map(services.map((service) => [service.id, service]));
  const missing = unknownP2PRelayServices(reason);
  return EXPECTED_P2P_RELAY_IDS.map((id) => byId.get(id) ?? missing.find((service) => service.id === id)!);
}

function terminalSafe(value: unknown, fallback: string): string {
  const text = typeof value === "string" ? value : value == null ? fallback : String(value);
  return text.replace(/[\u0000-\u001F\u007F-\u009F]/g, (character) =>
    `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );
}

function networkProxySummary(result: Record<string, unknown>): string {
  const proxies = Array.isArray(result.proxies)
    ? result.proxies.filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object" && !Array.isArray(item)))
    : [];
  return proxies.map((proxy) =>
    `- ${terminalSafe(proxy.name, "Proxy sem nome")} · ${terminalSafe(proxy.endpoint, "endpoint indisponível")} · ${terminalSafe(proxy.players, "?")}/${terminalSafe(proxy.capacity, "?")} jogadores`,
  ).join("\n") || "Nenhum proxy público encontrado.";
}

function languageText(pt: string, en: string): string {
  return getCurrentLanguage() === "pt-BR" ? pt : en;
}

function show(value: unknown, json: boolean, human: string): void {
  writeOutput(json ? value : human, { json });
}

function normalize(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

async function loadCatalog(url: string, label: string): Promise<CatalogEntry[]> {
  const value = await getJson<unknown>(url);
  if (!Array.isArray(value)) throw new CliError(`O catálogo ${label} não retornou uma lista JSON.`, 1);
  const invalid = value.findIndex((entry) => !entry || typeof entry !== "object" || Array.isArray(entry)
    || typeof (entry as Record<string, unknown>).id !== "string" || !(entry as Record<string, unknown>).id
    || typeof (entry as Record<string, unknown>).title !== "string" || !(entry as Record<string, unknown>).title);
  if (invalid !== -1) throw new CliError(`O catálogo ${label} contém um item inválido na posição ${invalid + 1} (id e title são obrigatórios).`, 1);
  return value as CatalogEntry[];
}

function catalogSummary(entries: CatalogEntry[], limit: number): string {
  return entries.slice(0, limit).map((entry) => {
    const category = typeof entry.category === "string" ? ` · ${terminalSafe(entry.category, "")}` : "";
    const version = typeof entry.version === "string" ? ` · ${terminalSafe(entry.version, "")}` : "";
    return `- ${terminalSafe(entry.title, "Item sem título")} (${terminalSafe(entry.id, "sem id")})${category}${version}`;
  }).join("\n") || languageText("Nenhum item encontrado.", "No items found.");
}

function registerCatalogCommands(parent: Command, kind: "maps" | "mods"): void {
  const isMaps = kind === "maps";
  const label = isMaps ? "Mcraft Maps" : "Mcraft Mods";
  const url = isMaps ? MAPS_CATALOG : MODS_CATALOG;
  const group = parent.command(kind).description(isMaps
    ? "consultar o catálogo público de mundos Minecraft"
    : "consultar o catálogo informativo de mods e suas fontes originais");

  const list = group.command("list").description("listar itens do catálogo")
    .option("--limit <number>", "quantidade máxima de resultados", "50")
    .option("--category <category>", "filtrar por categoria")
    .option("--tag <tag>", "filtrar por tag")
    .action(async (options: { limit: string; category?: string; tag?: string }) => {
      const entries = await loadCatalog(url, label);
      let filtered = entries;
      if (options.category) filtered = filtered.filter((item) => normalize(String(item.category ?? "")) === normalize(options.category!));
      if (options.tag) filtered = filtered.filter((item) => Array.isArray(item.tags) && item.tags.some((tag) => normalize(String(tag)) === normalize(options.tag!)));
      const limit = Math.max(1, Math.min(200, Number.parseInt(options.limit, 10) || 50));
      const json = Boolean(list.optsWithGlobals().json);
      show({ total: filtered.length, items: filtered.slice(0, limit) }, json, catalogSummary(filtered, limit));
    });

  group.command("search").description("pesquisar no catálogo")
    .argument("<term>", "termo de pesquisa")
    .option("--limit <number>", "quantidade máxima de resultados", "50")
    .action(async (term: string, options: { limit: string }) => {
      const entries = await loadCatalog(url, label);
      const needle = normalize(term);
      const filtered = entries.filter((item) => normalize(JSON.stringify(item)).includes(needle));
      const limit = Math.max(1, Math.min(200, Number.parseInt(options.limit, 10) || 50));
      const json = Boolean(group.optsWithGlobals().json);
      show({ query: term, total: filtered.length, items: filtered.slice(0, limit) }, json, catalogSummary(filtered, limit));
    });

  group.command("get").description("consultar um item pelo identificador")
    .argument("<id>", "identificador do item")
    .action(async (id: string) => {
      const entries = await loadCatalog(url, label);
      const matches = entries.filter((item) => item.id === id);
      if (matches.length === 0) throw new CliError(`Item não encontrado no catálogo: ${id}`, 2);
      if (matches.length > 1) throw new CliError(`Identificador ambíguo: ${id} (${matches.length} entradas duplicadas).`, 2);
      const entry = matches[0]!;
      const json = Boolean(group.optsWithGlobals().json);
      show(entry, json, `${entry.title} ( ${entry.id} )\n${String(entry.description ?? "")}`);
    });

  group.command("verify").description("validar a estrutura e a sintaxe das URLs do catálogo (sem testar disponibilidade remota)")
    .action(async () => {
      const entries = await loadCatalog(url, label);
      const issues: string[] = [];
      const ids = new Set<string>();
      for (const entry of entries) {
        if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
          issues.push("item não é um objeto JSON");
          continue;
        }
        if (typeof entry.id !== "string" || !entry.id.trim()) issues.push("item sem id");
        else if (ids.has(entry.id)) issues.push(`id duplicado: ${entry.id}`);
        else ids.add(entry.id);
        if (typeof entry.title !== "string" || !entry.title.trim()) issues.push(`${entry.id || "(sem id)"}: título ausente`);
        if (typeof entry.description !== "string") issues.push(`${entry.id || "(sem id)"}: descrição ausente`);
        const resource = isMaps ? entry.mapUrl : entry.sourceUrl;
        try {
          const parsed = new URL(String(resource));
          if (parsed.protocol !== "https:") throw new Error("URL não HTTPS");
        } catch {
          issues.push(`${entry.id || "(sem id)"}: ${isMaps ? "mapUrl" : "sourceUrl"} inválida`);
        }
        if (!Array.isArray(entry.tags)) issues.push(`${entry.id || "(sem id)"}: tags inválidas`);
        if (!isMaps && typeof entry.clientRepository !== "string") issues.push(`${entry.id || "(sem id)"}: clientRepository ausente`);
      }
      const report = { catalog: kind, total: entries.length, valid: issues.length === 0, linkAvailabilityChecked: false, issues };
      const json = Boolean(group.optsWithGlobals().json);
      show(report, json, issues.length
        ? `Catálogo com ${issues.length} problema(s):\n${issues.map((item) => `- ${item}`).join("\n")}`
        : `Catálogo ${label}: ${entries.length} itens; estrutura válida.`);
      if (issues.length) process.exitCode = 1;
    });
}

export function registerMcraftCommands(program: Command): void {
  const mcraft = program.command("mcraft").description("consultar os serviços públicos da plataforma Mcraft");

  const network = mcraft.command("network").description("consultar o diretório público de proxies");
  network.command("status").description("verificar a saúde do Mcraft Network")
    .action(async () => {
      const checks = await Promise.all(["/health", "/health/ready"].map(async (path) => {
        try {
          const response = await fetch(`${NETWORK_BASE}${path}`, { redirect: "error", signal: AbortSignal.timeout(10_000) });
          return { endpoint: path, ok: response.ok, status: response.status };
        } catch (error) {
          return { endpoint: path, ok: false, status: null, error: error instanceof Error ? error.message : "request failed" };
        }
      }));
      const report = { service: "Mcraft Network", checks, healthy: checks.every((check) => check.ok) };
      const json = Boolean(network.optsWithGlobals().json);
      show(report, json, checks.map((check) => `${check.endpoint}: HTTP ${check.status}`).join("\n"));
      if (!report.healthy) process.exitCode = 1;
    });
  network.command("list").description("listar proxies públicos")
    .option("--limit <number>", "itens por página (1–100)", "20")
    .option("--q <term>", "pesquisar por nome, descrição ou domínio")
    .option("--software <name>", "filtrar por software")
    .option("--available-only", "mostrar somente proxies com vagas")
    .option("--cursor <cursor>", "cursor da próxima página")
    .action(async (options: { limit: string; q?: string; software?: string; availableOnly?: boolean; cursor?: string }) => {
      const result = await fetchNetworkProxies(options);
      const json = Boolean(network.optsWithGlobals().json);
      show(result, json, networkProxySummary(result));
    });

  network.command("search").description("pesquisar proxies no diretório público")
    .argument("<term>", "termo para pesquisar por nome, descrição ou domínio")
    .option("--limit <number>", "itens por página (1–100)", "20")
    .option("--software <name>", "filtrar por software")
    .option("--available-only", "mostrar somente proxies com vagas")
    .option("--cursor <cursor>", "cursor da próxima página")
    .action(async (term: string, options: { limit: string; software?: string; availableOnly?: boolean; cursor?: string }) => {
      const query = term.trim();
      if (!query) throw new CliError("O termo de pesquisa não pode ficar vazio.", 2);
      const result = await fetchNetworkProxies({ ...options, q: query });
      const json = Boolean(network.optsWithGlobals().json);
      show({ ...result, query }, json, networkProxySummary(result));
    });

  network.command("get").description("consultar um proxy público")
    .argument("<id>", "UUID do proxy")
    .action(async (id: string) => {
      const result = await getJson<Record<string, unknown>>(`${NETWORK_BASE}/v1/proxies/${encodeURIComponent(id)}`);
      const json = Boolean(network.optsWithGlobals().json);
      show(result, json, JSON.stringify(result, null, 2));
    });
  network.command("verify").description("verificar a prontidão do Registry")
    .action(async () => {
      let report: { endpoint: string; healthy: boolean; status: number | null; error?: string };
      try {
        const response = await fetch(`${NETWORK_BASE}/health/ready`, { redirect: "error", signal: AbortSignal.timeout(10_000) });
        report = { endpoint: `${NETWORK_BASE}/health/ready`, healthy: response.ok, status: response.status };
      } catch (error) {
        report = { endpoint: `${NETWORK_BASE}/health/ready`, healthy: false, status: null, error: error instanceof Error ? error.message : "request failed" };
      }
      const json = Boolean(network.optsWithGlobals().json);
      show(report, json, `Mcraft Network Registry: ${report.status === null ? "sem resposta" : `HTTP ${report.status}`}`);
      if (!report.healthy) process.exitCode = 1;
    });

  registerCatalogCommands(mcraft, "maps");
  registerCatalogCommands(mcraft, "mods");

  const signal = mcraft.command("signal").description("consultar o serviço de heartbeats Mcraft Signal");
  signal.command("status").description("verificar liveness e prontidão do Signal")
    .action(async () => {
      const checks = await Promise.all(["/health", "/health/ready"].map(async (path) => {
        try {
          const response = await fetch(`https://signal.mcraft.centralmacatuba.qzz.io${path}`, { redirect: "error", signal: AbortSignal.timeout(10_000) });
          return { endpoint: path, ok: response.ok, status: response.status };
        } catch (error) {
          return { endpoint: path, ok: false, status: null, error: error instanceof Error ? error.message : "request failed" };
        }
      }));
      const report = { service: "Mcraft Signal", checks, healthy: checks.every((check) => check.ok) };
      const json = Boolean(signal.optsWithGlobals().json);
      show(report, json, checks.map((check) => `${check.endpoint}: HTTP ${check.status}`).join("\n"));
      if (!report.healthy) process.exitCode = 1;
    });
  signal.command("verify").description("verificar a prontidão do Signal e do Registry")
    .action(async () => {
      const checks = await Promise.all([
        ["signal", "https://signal.mcraft.centralmacatuba.qzz.io/health/ready"],
        ["registry", `${NETWORK_BASE}/health/ready`],
      ].map(async ([service, endpoint]) => {
        try {
          const response = await fetch(endpoint!, { redirect: "error", signal: AbortSignal.timeout(10_000) });
          return { service, endpoint, ok: response.ok, status: response.status };
        } catch (error) {
          return { service, endpoint, ok: false, status: null, error: error instanceof Error ? error.message : "request failed" };
        }
      }));
      const report = { ready: checks.every((check) => check.ok), checks };
      const json = Boolean(signal.optsWithGlobals().json);
      show(report, json, checks.map((check) => `${check.service}: ${check.status === null ? "sem resposta" : `HTTP ${check.status}`}`).join("\n"));
      if (!report.ready) process.exitCode = 1;
    });

  const p2p = mcraft.command("p2p").description("consultar os relays P2P monitorados");
  p2p.command("status").description("exibir o estado dos relays Trystero e PeerJS")
    .action(async () => {
      let services;
      try { services = await fetchMonitorServices(); }
      catch (error) { services = unknownP2PRelayServices(error instanceof Error ? error.message : "monitor indisponível"); }
      const selected = completeP2PRelayServices(selectP2PRelayServices(services), "relay não publicado pelo monitor");
      const json = Boolean(p2p.optsWithGlobals().json);
      show({ services: selected }, json, selected.map((service) => `- ${service.name}: ${service.state}`).join("\n") || "Nenhum dado de relay P2P disponível.");
    });
  p2p.command("verify").description("verificar se o monitor publicou dados recentes dos relays")
    .action(async () => {
      let services;
      try { services = await fetchMonitorServices(); }
      catch (error) { services = unknownP2PRelayServices(error instanceof Error ? error.message : "monitor indisponível"); }
      const selected = completeP2PRelayServices(selectP2PRelayServices(services), "relay esperado ausente no monitor");
      const available = selected.length === EXPECTED_P2P_RELAY_IDS.length && selected.every((service) => service.state === "operational");
      const json = Boolean(p2p.optsWithGlobals().json);
      show({ available, services: selected }, json, available ? "Dados recentes dos relays P2P disponíveis." : "Dados do monitor ausentes ou desatualizados.");
      if (!available) process.exitCode = 1;
    });
}
