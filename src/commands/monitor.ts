import { Command } from "commander";
import { writeOutput } from "../core/output.js";
import { getCurrentLanguage } from "../core/i18n.js";
import { fetchMonitorDocument, fetchMonitorServices } from "../integrations/public-status.js";

function text(pt: string, en: string): string {
  return getCurrentLanguage() === "pt-BR" ? pt : en;
}

export function registerMonitorCommands(program: Command): void {
  const monitor = program.command("monitor").description(text("consultar o monitor de integridade dos relays WebSocket", "inspect WebSocket relay monitoring"));
  monitor.command("status").description(text("consultar o estado geral do WebSocket Monitor", "read the WebSocket Monitor overall state"))
    .action(async () => {
      const document = await fetchMonitorDocument<{ generatedAt: string; overallStatus: string; services: unknown[] }>("status");
      const generatedAt = Date.parse(document.generatedAt);
      const stale = !Number.isFinite(generatedAt) || generatedAt > Date.now() || Date.now() - generatedAt > 45 * 60_000;
      const report = { ...document, overallStatus: stale ? "unknown" : document.overallStatus, stale, freshness: stale ? "stale-or-invalid" : "fresh" };
      const json = Boolean(monitor.optsWithGlobals().json);
      writeOutput(json ? report : `WebSocket Monitor: ${report.overallStatus}${stale ? " (dados desatualizados)" : ""}\nGerado em: ${document.generatedAt}\nServiços: ${document.services.length}\nhttps://websocket.centralmacatuba.qzz.io`, { json });
    });
  monitor.command("services").description(text("listar os serviços WebSocket monitorados", "list monitored WebSocket services"))
    .action(async () => {
      const services = await fetchMonitorServices();
      const json = Boolean(monitor.optsWithGlobals().json);
      writeOutput(json ? { services } : services.map((service) => `- [${service.state}] ${service.name} · ${service.responseTimeMs ?? "—"} ms`).join("\n"), { json });
    });
  monitor.command("incidents").description(text("consultar incidentes ativos e anteriores", "list active and past incidents"))
    .action(async () => {
      const document = await fetchMonitorDocument<{ generatedAt: string; incidents: Array<Record<string, unknown>> }>("incidents");
      const json = Boolean(monitor.optsWithGlobals().json);
      const incidents = Array.isArray(document.incidents) ? document.incidents : [];
      writeOutput(json ? document : incidents.map((incident) => `- [${String(incident.state ?? "unknown")}] ${String(incident.title ?? "Incidente")} · ${String(incident.startedAt ?? "")} · ${String(incident.url ?? "")}`).join("\n") || text("Nenhum incidente registrado.", "No incidents recorded."), { json });
    });
  monitor.command("history").description(text("resumir o histórico de verificações por serviço", "summarize check history by service"))
    .option("--service <id>", "filtrar por identificador do serviço")
    .action(async (options: { service?: string }) => {
      const document = await fetchMonitorDocument<{ generatedAt: string; services: Record<string, number[][]> }>("history");
      const entries = Object.entries(document.services ?? {}).filter(([id]) => !options.service || id === options.service)
        .map(([id, samples]) => ({ id, checks: samples.length, lastSampleAt: samples.length ? new Date(samples[samples.length - 1]![0]!).toISOString() : null }));
      const json = Boolean(monitor.optsWithGlobals().json);
      writeOutput(json ? { generatedAt: document.generatedAt, services: entries } : entries.map((item) => `- ${item.id}: ${item.checks} amostras; última: ${item.lastSampleAt ?? "sem dados"}`).join("\n"), { json });
    });
}
