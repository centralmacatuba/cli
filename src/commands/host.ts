import { Command } from "commander";
import { writeOutput } from "../core/output.js";
import { getCurrentLanguage } from "../core/i18n.js";
import { fetchUpptimeServices, overallServiceState, type PublicServiceStatus } from "../integrations/public-status.js";

function text(pt: string, en: string): string {
  return getCurrentLanguage() === "pt-BR" ? pt : en;
}

function renderServices(services: PublicServiceStatus[]): string {
  return services.map((service) => {
    const latency = service.responseTimeMs === null ? "—" : `${service.responseTimeMs} ms`;
    const updated = service.checkedAt ? new Date(service.checkedAt).toLocaleString() : "—";
    return `- [${service.state}] ${service.name} · ${latency} · ${updated}`;
  }).join("\\n") || text("Nenhum serviço encontrado.", "No services found.");
}

export function registerHostCommands(program: Command): void {
  const host = program.command("host").description(text("consultar a plataforma Central Macatuba - HOST", "inspect the Central Macatuba - HOST platform"));

  host.command("status").description(text("consultar o status público dos serviços HOST", "read the public HOST service status"))
    .action(async () => {
      const services = await fetchUpptimeServices("host");
      const report = { source: "centralmacatuba/status-host", overall: overallServiceState(services), services };
      const json = Boolean(host.optsWithGlobals().json);
      writeOutput(json ? report : `HOST · ${report.overall}\\n${renderServices(services)}\\n\\nStatus: https://status.host.centralmacatuba.qzz.io`, { json });
      if (services.some((service) => service.state === "down")) process.exitCode = 1;
    });

  host.command("doctor").description(text("diagnosticar a disponibilidade pública da plataforma HOST", "check public HOST platform availability"))
    .action(async () => {
      const services = await fetchUpptimeServices("host");
      const apiResponse = await fetch("https://api.host.centralmacatuba.qzz.io/health", {
        redirect: "error", signal: AbortSignal.timeout(10_000), cache: "no-store",
      }).catch(() => null);
      const api = { endpoint: "https://api.host.centralmacatuba.qzz.io/health", healthy: Boolean(apiResponse?.ok), status: apiResponse?.status ?? null };
      const report = { api, statusPage: "https://status.host.centralmacatuba.qzz.io", services, healthy: api.healthy && services.every((service) => service.state === "operational") };
      const json = Boolean(host.optsWithGlobals().json);
      writeOutput(json ? report : `API HOST: ${api.status ? `HTTP ${api.status}` : "sem resposta"}\\nServiços monitorados: ${services.length}\\nEstado geral: ${overallServiceState(services)}`, { json });
      if (!report.healthy) process.exitCode = 1;
    });

  const api = host.command("api").description(text("verificações públicas da API HOST", "public HOST API checks"));
  api.command("health").description(text("consultar o endpoint público de integridade", "check the public health endpoint"))
    .action(async () => {
      const response = await fetch("https://api.host.centralmacatuba.qzz.io/health", { redirect: "error", signal: AbortSignal.timeout(10_000), cache: "no-store" });
      const report = { healthy: response.ok, status: response.status, endpoint: "https://api.host.centralmacatuba.qzz.io/health" };
      const json = Boolean(api.optsWithGlobals().json);
      writeOutput(json ? report : `HOST API: HTTP ${response.status}`, { json });
      if (!response.ok) process.exitCode = 1;
    });

  host.addHelpText("after", text(
    "\\nAs operações de conta, domínios, bancos e tickets serão habilitadas após existir autenticação nativa segura para a CLI. A API Admin HMAC do HOST é servidor-servidor e não deve receber segredos administrativos armazenados em uma CLI de usuário.",
    "\\nAccount, domain, database and ticket operations will be enabled after a secure native CLI authentication flow exists. The HOST HMAC Admin API is server-to-server and must not expose administrative secrets to a user CLI.",
  ));
}
