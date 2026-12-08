import { Command } from "commander";
import { writeOutput } from "../core/output.js";
import { getCurrentLanguage } from "../core/i18n.js";
import { fetchUpptimeServices, overallServiceState, type PublicServiceStatus } from "../integrations/public-status.js";

function text(pt: string, en: string): string {
  return getCurrentLanguage() === "pt-BR" ? pt : en;
}

const HOST_API = "https://api.host.centralmacatuba.qzz.io";

async function checkHostApiHealth(): Promise<{ healthy: boolean; status: number | null; endpoint: string; response: unknown }> {
  const input = encodeURIComponent(JSON.stringify({ json: { timestamp: Date.now() } }));
  const endpoint = `${HOST_API}/api/trpc/system.health?input=${input}`;
  try {
    const response = await fetch(endpoint, { headers: { accept: "application/json" }, redirect: "error", signal: AbortSignal.timeout(10_000) });
    const body: unknown = await response.json().catch(() => null);
    const data = body && typeof body === "object" ? (body as { result?: { data?: { json?: { ok?: boolean }; ok?: boolean } } }).result?.data : undefined;
    const ok = data && typeof data === "object" ? (data.json?.ok === true || data.ok === true) : false;
    return { healthy: response.ok && ok, status: response.status, endpoint, response: body };
  } catch (error) {
    return { healthy: false, status: null, endpoint, response: error instanceof Error ? error.message : "request failed" };
  }
}

function renderServices(services: PublicServiceStatus[]): string {
  return services.map((service) => {
    const latency = service.responseTimeMs === null ? "—" : `${service.responseTimeMs} ms`;
    const updated = service.checkedAt ? new Date(service.checkedAt).toLocaleString() : "—";
    return `- [${service.state}] ${service.name} · ${latency} · ${updated}`;
  }).join("\n") || text("Nenhum serviço encontrado.", "No services found.");
}

export function registerHostCommands(program: Command): void {
  const host = program.command("host").description(text("consultar a plataforma Central Macatuba - HOST", "inspect the Central Macatuba - HOST platform"));

  host.command("status").description(text("consultar o status público dos serviços HOST", "read the public HOST service status"))
    .action(async () => {
      const services = await fetchUpptimeServices("host");
      const report = { source: "centralmacatuba/status-host", overall: overallServiceState(services), services };
      const json = Boolean(host.optsWithGlobals().json);
      writeOutput(json ? report : `HOST · ${report.overall}\n${renderServices(services)}\n\n${text("Status", "Status")}: https://status.host.centralmacatuba.qzz.io`, { json });
      if (services.some((service) => service.state === "down")) process.exitCode = 1;
    });

  host.command("doctor").description(text("diagnosticar a disponibilidade pública da plataforma HOST", "check public HOST platform availability"))
    .action(async () => {
      const services = await fetchUpptimeServices("host");
      const api = await checkHostApiHealth();
      const report = { api, statusPage: "https://status.host.centralmacatuba.qzz.io", services, healthy: api.healthy && services.every((service) => service.state === "operational") };
      const json = Boolean(host.optsWithGlobals().json);
      writeOutput(json ? report : `${text("API HOST", "HOST API")}: ${api.status === null ? text("sem resposta", "no response") : `HTTP ${api.status}`} · ${api.healthy ? text("saudável", "healthy") : text("não saudável", "unhealthy")}\n${text("Serviços monitorados", "Monitored services")}: ${services.length}\n${text("Estado geral", "Overall state")}: ${overallServiceState(services)}`, { json });
      if (!report.healthy) process.exitCode = 1;
    });

  const api = host.command("api").description(text("verificações públicas da API HOST", "public HOST API checks"));
  api.command("health").description(text("consultar o endpoint público de integridade", "check the public health endpoint"))
    .action(async () => {
      const report = await checkHostApiHealth();
      const json = Boolean(api.optsWithGlobals().json);
      writeOutput(json ? report : `${text("HOST API", "HOST API")}: ${report.status === null ? text("sem resposta", "no response") : `HTTP ${report.status}`} · ${report.healthy ? text("saudável", "healthy") : text("não saudável", "unhealthy")}`, { json });
      if (!report.healthy) process.exitCode = 1;
    });

  host.addHelpText("after", text(
    text("\nAs operações de conta, domínios, bancos e tickets serão habilitadas após existir autenticação nativa segura para a CLI. A API Admin HMAC do HOST é servidor-servidor e não deve receber segredos administrativos armazenados em uma CLI de usuário.", "\nAccount, domain, database and ticket operations will be enabled once the CLI has secure native authentication. The HOST Admin HMAC API is server-to-server and must not receive administrative secrets stored in a user CLI."),
    "\nAccount, domain, database and ticket operations will be enabled after a secure native CLI authentication flow exists. The HOST HMAC Admin API is server-to-server and must not expose administrative secrets to a user CLI.",
  ));
}
