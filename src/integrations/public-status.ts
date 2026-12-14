export type ServiceState = "operational" | "degraded" | "down" | "maintenance" | "unknown";

export interface PublicServiceStatus {
  id: string;
  name: string;
  state: ServiceState;
  url: string;
  source: string;
  checkedAt: string | null;
  responseTimeMs: number | null;
  uptimePercent?: number | null;
  reason?: string;
}

export interface UpptimeSite {
  id: string;
  name: string;
  url: string;
}

const RAW_BASE = "https://raw.githubusercontent.com";
const UPPTIME_REPOSITORIES = {
  core: "centralmacatuba/status",
  host: "centralmacatuba/status-host",
} as const;
const MONITOR_URLS = [
  "https://websocket.centralmacatuba.qzz.io/data",
  "https://centralmacatuba.github.io/websocket-monitor/data",
];

function scalar(document: string, key: string): string | undefined {
  const prefix = `${key}:`;
  for (const line of document.split(/\r?\n/)) {
    if (!line.startsWith(prefix)) continue;
    return line.slice(prefix.length).trim().replace(/^["']|["']$/g, "");
  }
  return undefined;
}
function yamlScalar(value: string): string {
  const trimmed = value.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    try { return JSON.parse(trimmed) as string; } catch { return trimmed.slice(1, -1); }
  }
  if (trimmed.startsWith("'") && trimmed.endsWith("'")) return trimmed.slice(1, -1).replace(/''/g, "'");
  return trimmed.replace(/\s+#.*$/, "").trim();
}

/** Reads only active entries in the top-level sites list of an Upptime config. */
export function parseUpptimeSites(document: string): UpptimeSite[] {
  const sites: UpptimeSite[] = [];
  let inSites = false;
  let current: { name?: string; slug?: string; url?: string } | undefined;

  const saveCurrent = () => {
    if (!current?.name || !current.url) return;
    const generatedSlug = current.name.toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const id = current.slug || generatedSlug;
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,99}$/.test(id)) return;
    sites.push({
      id,
      name: current.name,
      // Do not expose the name of a secret used to inject a private URL.
      url: current.url.startsWith("$") ? "URL definida por secret no Upptime" : current.url,
    });
  };

  for (const line of document.split(/\r?\n/)) {
    if (!inSites) {
      if (/^sites:\s*(?:#.*)?$/.test(line)) inSites = true;
      continue;
    }
    if (/^\S/.test(line) && line.trim() && !line.startsWith("#")) break;
    if (/^\s{2}-\s+name:\s*/.test(line)) {
      saveCurrent();
      current = { name: yamlScalar(line.replace(/^\s{2}-\s+name:\s*/, "")) };
      continue;
    }
    if (!current) continue;
    const field = line.match(/^\s{4}(slug|url):\s*(.*?)\s*$/);
    if (field) current[field[1] as "slug" | "url"] = yamlScalar(field[2] ?? "");
  }
  saveCurrent();
  return sites;
}

export function isMcraftUpptimeSite(site: UpptimeSite): boolean {
  return /mcraft/i.test(`${site.id} ${site.name} ${site.url}`);
}

export function parseUpptimeHistory(document: string, site: UpptimeSite, source: string, now = Date.now()): PublicServiceStatus {
  const rawStatus = scalar(document, "status");
  const checkedAt = scalar(document, "lastUpdated") ?? null;
  const timestamp = checkedAt ? Date.parse(checkedAt) : Number.NaN;
  const responseTime = Number(scalar(document, "responseTime"));
  const state: ServiceState = !Number.isFinite(timestamp) || timestamp > now || now - timestamp > 45 * 60_000
    ? "unknown"
    : rawStatus === "up" ? "operational" : rawStatus === "down" ? "down" : "unknown";
  return {
    id: site.id,
    name: site.name,
    state,
    url: site.url,
    source,
    checkedAt: Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : checkedAt,
    responseTimeMs: Number.isFinite(responseTime) && responseTime >= 0 ? responseTime : null,
    ...(state === "unknown" ? { reason: rawStatus === "up" || rawStatus === "down" ? "dados desatualizados ou incompletos" : "status não reconhecido" } : {}),
  };
}

async function fetchText(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: { accept: "text/plain, application/json" },
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.text();
}

function sourceName(repository: string): string {
  return repository === UPPTIME_REPOSITORIES.core ? "Central Macatuba Status" : "HOST Status";
}

async function fetchUpptimeSite(repository: string, site: UpptimeSite): Promise<PublicServiceStatus> {
  const source = sourceName(repository);
  try {
    const document = await fetchText(`${RAW_BASE}/${repository}/HEAD/history/${site.id}.yml`);
    return parseUpptimeHistory(document, site, source);
  } catch (error) {
    return {
      id: site.id, name: site.name, state: "unknown", url: site.url, source,
      checkedAt: null, responseTimeMs: null,
      reason: error instanceof Error ? error.message : "não foi possível consultar o histórico",
    };
  }
}

async function fetchUpptimeRepository(repository: string, includeSite: (site: UpptimeSite) => boolean): Promise<PublicServiceStatus[]> {
  const source = sourceName(repository);
  try {
    const config = await fetchText(`${RAW_BASE}/${repository}/HEAD/.upptimerc.yml`);
    const sites = parseUpptimeSites(config).filter(includeSite);
    if (!sites.length) {
      return [{
        id: `${repository === UPPTIME_REPOSITORIES.core ? "core" : "host"}:upptime-config`, name: "Nenhum monitor encontrado na configuração Upptime",
        state: "unknown", url: `https://github.com/${repository}`, source,
        checkedAt: null, responseTimeMs: null, reason: "a lista sites do .upptimerc.yml está vazia ou não pôde ser interpretada",
      }];
    }
    const prefix = repository === UPPTIME_REPOSITORIES.core ? "core" : "host";
    const results = await Promise.all(sites.map((site) => fetchUpptimeSite(repository, site)));
    return results.map((service) => ({ ...service, id: `${prefix}:${service.id}` }));
  } catch (error) {
    return [{
      id: `${repository === UPPTIME_REPOSITORIES.core ? "core" : "host"}:upptime-config`, name: "Configuração Upptime indisponível",
      state: "unknown", url: `https://github.com/${repository}`, source,
      checkedAt: null, responseTimeMs: null,
      reason: error instanceof Error ? error.message : "não foi possível consultar .upptimerc.yml",
    }];
  }
}

export async function fetchUpptimeServices(group: "core" | "host" | "mcraft" | "all"): Promise<PublicServiceStatus[]> {
  const tasks: Array<Promise<PublicServiceStatus[]>> = [];
  if (group === "core" || group === "all") {
    tasks.push(fetchUpptimeRepository(UPPTIME_REPOSITORIES.core, (site) => group === "all" || !isMcraftUpptimeSite(site)));
  }
  if (group === "host" || group === "all") {
    tasks.push(fetchUpptimeRepository(UPPTIME_REPOSITORIES.host, () => true));
  }
  if (group === "mcraft") {
    tasks.push(fetchUpptimeRepository(UPPTIME_REPOSITORIES.core, isMcraftUpptimeSite));
  }
  return (await Promise.all(tasks)).flat();
}

const MONITOR_DOCUMENT_MAX_BYTES = 2 * 1024 * 1024;

async function readMonitorJson(response: Response): Promise<unknown> {
  const declaredLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > MONITOR_DOCUMENT_MAX_BYTES) {
    throw new Error("documento excede o limite de 2 MiB");
  }
  if (!response.body) throw new Error("resposta sem corpo");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MONITOR_DOCUMENT_MAX_BYTES) {
        await reader.cancel();
        throw new Error("documento excede o limite de 2 MiB");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  try { return JSON.parse(new TextDecoder().decode(bytes)) as unknown; }
  catch { throw new Error("JSON inválido"); }
}

export async function fetchMonitorDocument<T>(
  name: "status" | "history" | "incidents",
  validate?: (document: unknown) => boolean,
): Promise<T> {
  const defaultValidate = (document: unknown): boolean => {
    if (!document || typeof document !== "object" || Array.isArray(document)) return false;
    const value = document as Record<string, unknown>;
    if (typeof value.generatedAt !== "string" || !Number.isFinite(Date.parse(value.generatedAt))) return false;
    if (name === "status") return isMonitorStatusDocument(document);
    if (name === "history") {
      return Boolean(value.services) && typeof value.services === "object" && !Array.isArray(value.services) &&
        Object.values(value.services as Record<string, unknown>).every((samples) =>
          Array.isArray(samples) && samples.every((sample) => Array.isArray(sample) && sample.length === 2 &&
            typeof sample[0] === "number" && Number.isSafeInteger(sample[0]) && Number.isFinite(new Date(sample[0]).getTime()) &&
            typeof sample[1] === "number" && Number.isFinite(sample[1])),
        );
    }
    return Array.isArray(value.incidents) && value.incidents.every((incident) =>
      Boolean(incident) && typeof incident === "object" && !Array.isArray(incident),
    );
  };
  let lastError: unknown;
  for (const base of MONITOR_URLS) {
    try {
      const response = await fetch(`${base}/${name}.json`, {
        headers: { accept: "application/json" },
        redirect: "error",
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const document = await readMonitorJson(response);
      if (!defaultValidate(document) || (validate && !validate(document))) throw new Error("documento desatualizado ou incompatível com o schema");
      return document as T;
    } catch (error) {
      lastError = error;
    }
  }
  throw new Error(`WebSocket Monitor ainda não publicou dados públicos válidos (${lastError instanceof Error ? lastError.message : "sem resposta"}).`);
}

export interface MonitorService {
  id: string;
  name: string;
  status: ServiceState;
  statusReason?: string | null;
  lastCheckedAt: string | null;
  latencyMs: number | null;
  uptime?: Record<string, { uptime: number | null; checks: number; successfulChecks: number; failedChecks: number }>;
  staleAfterMs?: number;
}

export function isMonitorStatusDocument(value: unknown): value is { schemaVersion: number; services: MonitorService[]; generatedAt: string; overallStatus: string } {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const document = value as Record<string, unknown>;
  const ids = new Set<string>();
  return document.schemaVersion === 1 && typeof document.generatedAt === "string" &&
    Number.isFinite(Date.parse(document.generatedAt)) && typeof document.overallStatus === "string" &&
    ["operational", "degraded", "down", "maintenance", "unknown"].includes(document.overallStatus) &&
    Array.isArray(document.services) && document.services.length > 0 && document.services.every((service) => {
      if (!service || typeof service !== "object" || Array.isArray(service)) return false;
      const item = service as Record<string, unknown>;
      if (typeof item.id !== "string" || !item.id.trim() || ids.has(item.id) ||
          typeof item.name !== "string" || !item.name.trim() ||
          (item.staleAfterMs !== undefined && (typeof item.staleAfterMs !== "number" ||
            !Number.isFinite(item.staleAfterMs) || item.staleAfterMs <= 0 || item.staleAfterMs > 24 * 60 * 60_000)) ||
          !["operational", "degraded", "down", "maintenance", "unknown"].includes(String(item.status)) ||
          !(item.lastCheckedAt === null || (typeof item.lastCheckedAt === "string" && Number.isFinite(Date.parse(item.lastCheckedAt)))) ||
          !(item.latencyMs === null || (typeof item.latencyMs === "number" && Number.isFinite(item.latencyMs) && item.latencyMs >= 0))) return false;
      ids.add(item.id);
      return true;
    });
}

export async function fetchMonitorServices(now = Date.now()): Promise<PublicServiceStatus[]> {
  const document = await fetchMonitorDocument<{ schemaVersion: number; services: MonitorService[] }>("status", isMonitorStatusDocument);
  return document.services.map((service) => {
    const checked = service.lastCheckedAt ? Date.parse(service.lastCheckedAt) : Number.NaN;
    const uptime24h = service.uptime?.["24h"];
    const staleAfterMs = Math.min(service.staleAfterMs ?? 45 * 60_000, 24 * 60 * 60_000);
    const stale = !Number.isFinite(checked) || checked > now || now - checked > staleAfterMs;
    const state: ServiceState = stale ? "unknown" : service.status;
    return {
      id: service.id, name: service.name, state,
      url: "https://websocket.centralmacatuba.qzz.io",
      source: "WebSocket Monitor",
      checkedAt: Number.isFinite(checked) ? new Date(checked).toISOString() : null,
      responseTimeMs: service.latencyMs,
      ...(uptime24h?.uptime !== undefined ? { uptimePercent: uptime24h.uptime } : {}),
      ...(stale ? { reason: "amostra de protocolo desatualizada" } : {}),
    };
  });
}

export function unknownP2PRelayServices(reason: string): PublicServiceStatus[] {
  return ["mcraft-p2p", "mcraft-p2p-peerjs", "eaglercraft-relay", "eaglercraft-wisp"].map((id) => ({
    id, name: id, state: "unknown", url: "https://websocket.centralmacatuba.qzz.io",
    source: "WebSocket Monitor", checkedAt: null, responseTimeMs: null, reason,
  }));
}

export function completeP2PRelayServices(services: PublicServiceStatus[], reason: string): PublicServiceStatus[] {
  const expected = ["mcraft-p2p", "mcraft-p2p-peerjs", "eaglercraft-relay", "eaglercraft-wisp"];
  const selected = selectP2PRelayServices(services);
  const byId = new Map(selected.map((service) => [service.id, service]));
  const missing = unknownP2PRelayServices(reason);
  return expected.map((id) => byId.get(id) ?? missing.find((service) => service.id === id)!);
}

export function selectP2PRelayServices(services: PublicServiceStatus[]): PublicServiceStatus[] {
  return services.filter((service) => /p2p|eaglercraft.*(?:relay|wisp)|(?:relay|wisp).*eaglercraft/i.test(
    `${service.id} ${service.name} ${service.url}`,
  ));
}

export function overallServiceState(services: PublicServiceStatus[]): ServiceState {
  const priority: ServiceState[] = ["down", "degraded", "unknown", "maintenance", "operational"];
  return priority.find((state) => services.some((service) => service.state === state)) ?? "unknown";
}

export function filterServices(services: PublicServiceStatus[], query: string): PublicServiceStatus[] {
  const normalized = query.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return services.filter((service) => `${service.id} ${service.name} ${service.url}`
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().includes(normalized));
}
