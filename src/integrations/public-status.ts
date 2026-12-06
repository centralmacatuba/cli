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

interface UpptimeSite {
  id: string;
  name: string;
  url: string;
}

const CORE_SITES: UpptimeSite[] = [
  { id: "principal", name: "Site principal", url: "https://centralmacatuba.qzz.io" },
  { id: "segundario", name: "Site principal (secundário)", url: "https://centralmacatuba.dpdns.org" },
  { id: "cdn", name: "CDN", url: "https://cdn.centralmacatuba.qzz.io" },
  { id: "cloudflare", name: "CDN (R2)", url: "https://cdn.r2.centralmacatuba.qzz.io/status.txt" },
  { id: "forum", name: "Fórum", url: "https://centralmacatuba.discourse.group" },
  { id: "wiki", name: "Wiki", url: "https://wiki.servicos.centralmacatuba.dpdns.org/wiki/P%C3%A1gina_principal" },
  { id: "status", name: "Central Macatuba Status", url: "https://status.centralmacatuba.qzz.io" },
  { id: "websub", name: "WebSub HUB", url: "https://webshub.centralmacatuba.qzz.io/health" },
  { id: "api-sdk", name: "Documentação da API", url: "https://sdk.centralmacatuba.qzz.io" },
  { id: "mcp", name: "MCP", url: "https://mcp.centralmacatuba.qzz.io" },
  { id: "mcp-docs", name: "Documentação MCP", url: "https://docs.mcp.centralmacatuba.qzz.io" },
  { id: "mcraft-proxy-texture", name: "Mcraft Proxy Texture", url: "https://texture.proxy.mcraft.centralmacatuba.qzz.io" },
  { id: "mcraft-maps", name: "Mcraft Maps", url: "https://maps.mcraft.centralmacatuba.qzz.io" },
  { id: "r2-mcraft", name: "Mcraft R2", url: "https://mcraft.r2.centralmacatuba.qzz.io/status.txt" },
  { id: "teste", name: "Site de teste", url: "https://teste.centralmacatuba.dpdns.org" },
];

const HOST_SITES: UpptimeSite[] = [
  { id: "homepage", name: "HOST — Homepage", url: "https://host.centralmacatuba.qzz.io" },
  { id: "dash", name: "HOST — Dashboard", url: "https://dash.host.centralmacatuba.qzz.io" },
  { id: "status", name: "HOST — Status", url: "https://status.host.centralmacatuba.qzz.io" },
  { id: "cpanel", name: "HOST — cPanel", url: "https://cpanel.hosting.centralmacatuba.qzz.io" },
  { id: "ns1", name: "HOST — NS1", url: "ns1.host.centralmacatuba.qzz.io:53" },
  { id: "ns2", name: "HOST — NS2", url: "ns2.host.centralmacatuba.qzz.io:53" },
  { id: "ftpupload-ftp", name: "FTPUpload — FTP", url: "ftpupload.net:21" },
  { id: "ftpupload-web", name: "FTPUpload — Web", url: "serviço de gerenciamento de arquivos" },
  { id: "softaculous", name: "Softaculous", url: "https://softaculous.com" },
  { id: "phpmyadmin", name: "phpMyAdmin", url: "https://php-myadmin.net" },
  { id: "mofh-ns1", name: "MOFH — NS1", url: "ns1.byet.org:53" },
  { id: "mofh-ns2", name: "MOFH — NS2", url: "ns2.byet.org:53" },
  { id: "mofh-ns3", name: "MOFH — NS3", url: "ns3.byet.org:53" },
  { id: "mofh-ns4", name: "MOFH — NS4", url: "ns4.byet.org:53" },
  { id: "mofh-ns5", name: "MOFH — NS5", url: "ns5.byet.org:53" },
];

const RAW_BASE = "https://raw.githubusercontent.com";
const MONITOR_URLS = [
  "https://websocket.centralmacatuba.qzz.io/data",
  "https://centralmacatuba.github.io/websocket-monitor/data",
];

function scalar(document: string, key: string): string | undefined {
  const match = document.match(new RegExp(`^${key}:\\s*(.*?)\\s*$`, "m"));
  return match?.[1]?.replace(/^["']|["']$/g, "");
}

export function parseUpptimeHistory(document: string, site: UpptimeSite, source: string, now = Date.now()): PublicServiceStatus {
  const rawStatus = scalar(document, "status");
  const checkedAt = scalar(document, "lastUpdated") ?? null;
  const timestamp = checkedAt ? Date.parse(checkedAt) : Number.NaN;
  const responseTime = Number(scalar(document, "responseTime"));
  const state: ServiceState = !Number.isFinite(timestamp) || now - timestamp > 45 * 60_000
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
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.text();
}

async function fetchUpptimeSite(repository: string, site: UpptimeSite): Promise<PublicServiceStatus> {
  const source = repository === "centralmacatuba/status" ? "Central Macatuba Status" : "HOST Status";
  try {
    const document = await fetchText(`${RAW_BASE}/${repository}/master/history/${site.id}.yml`);
    return parseUpptimeHistory(document, site, source);
  } catch (error) {
    return {
      id: site.id, name: site.name, state: "unknown", url: site.url, source,
      checkedAt: null, responseTimeMs: null,
      reason: error instanceof Error ? error.message : "não foi possível consultar o histórico",
    };
  }
}

export async function fetchUpptimeServices(group: "core" | "host" | "mcraft" | "all"): Promise<PublicServiceStatus[]> {
  const tasks: Array<Promise<PublicServiceStatus>> = [];
  if (group === "core" || group === "all") {
    for (const site of CORE_SITES.filter((item) => group !== "mcraft" || item.id.startsWith("mcraft-") || item.id === "r2-mcraft")) {
      tasks.push(fetchUpptimeSite("centralmacatuba/status", site));
    }
  }
  if (group === "host" || group === "all") {
    for (const site of HOST_SITES) tasks.push(fetchUpptimeSite("centralmacatuba/status-host", site));
  }
  if (group === "mcraft") {
    for (const site of CORE_SITES.filter((item) => item.id.startsWith("mcraft-") || item.id === "r2-mcraft")) {
      tasks.push(fetchUpptimeSite("centralmacatuba/status", site));
    }
  }
  return Promise.all(tasks);
}

export async function fetchMonitorDocument<T>(name: "status" | "history" | "incidents"): Promise<T> {
  let lastError: unknown;
  for (const base of MONITOR_URLS) {
    try {
      const response = await fetch(`${base}/${name}.json`, {
        headers: { accept: "application/json" },
        redirect: "error",
        signal: AbortSignal.timeout(10_000),
        cache: "no-store",
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json() as T;
    } catch (error) {
      lastError = error;
    }
  }
  throw new Error(`WebSocket Monitor ainda não publicou os dados públicos (${lastError instanceof Error ? lastError.message : "sem resposta"}).`);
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

export async function fetchMonitorServices(now = Date.now()): Promise<PublicServiceStatus[]> {
  const document = await fetchMonitorDocument<{ schemaVersion: number; services: MonitorService[] }>("status");
  if (document.schemaVersion !== 1 || !Array.isArray(document.services)) throw new Error("Contrato de status do WebSocket Monitor incompatível.");
  return document.services.map((service) => {
    const checked = service.lastCheckedAt ? Date.parse(service.lastCheckedAt) : Number.NaN;
    const uptime24h = service.uptime?.["24h"];
    const stale = !Number.isFinite(checked) || (service.staleAfterMs !== undefined && now - checked > service.staleAfterMs);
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

export function overallServiceState(services: PublicServiceStatus[]): ServiceState {
  const priority: ServiceState[] = ["down", "degraded", "unknown", "maintenance", "operational"];
  return priority.find((state) => services.some((service) => service.state === state)) ?? "unknown";
}

export function filterServices(services: PublicServiceStatus[], query: string): PublicServiceStatus[] {
  const normalized = query.normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").toLowerCase();
  return services.filter((service) => `${service.id} ${service.name} ${service.url}`
    .normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").toLowerCase().includes(normalized));
}
