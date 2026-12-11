import { Command } from "commander";
import { writeOutput } from "../core/output.js";
import { getCurrentLanguage } from "../core/i18n.js";
import {
  completeP2PRelayServices, fetchMonitorServices, fetchUpptimeServices, overallServiceState, unknownP2PRelayServices, selectP2PRelayServices, filterServices,
  type PublicServiceStatus,
} from "../integrations/public-status.js";

type StatusGroup = "all" | "core" | "host" | "mcraft";

function text(pt: string, en: string): string {
  return getCurrentLanguage() === "pt-BR" ? pt : en;
}

function render(services: PublicServiceStatus[]): string {
  return services.map((service) => {
    const latency = service.responseTimeMs === null ? "—" : `${service.responseTimeMs} ms`;
    return `- [${service.state}] ${service.name} · ${latency}`;
  }).join("\n") || text("Nenhum serviço encontrado.", "No services found.");
}

export async function collectStatus(group: StatusGroup): Promise<{ group: StatusGroup; overall: string; services: PublicServiceStatus[]; sources: Record<string, string> }> {
  const services: PublicServiceStatus[] = [];
  const sources: Record<string, string> = {};

  if (group === "all") {
    const [core, monitor] = await Promise.all([
      fetchUpptimeServices("all"),
      fetchMonitorServices().catch((error) => {
        sources["centralmacatuba/websocket-monitor"] = error instanceof Error ? error.message : "indisponível";
        return unknownP2PRelayServices(sources["centralmacatuba/websocket-monitor"] ?? "dados do monitor indisponíveis");
      }),
    ]);
    const observedRelays = selectP2PRelayServices(monitor);
    services.push(...core, ...completeP2PRelayServices(monitor, sources["centralmacatuba/websocket-monitor"] ?? "relay não publicado pelo monitor"));
    sources["centralmacatuba/status"] = "Upptime";
    sources["centralmacatuba/status-host"] = "Upptime";
    if (observedRelays.length && !sources["centralmacatuba/websocket-monitor"]) sources["centralmacatuba/websocket-monitor"] = "WebSocket Monitor status page";
    else if (!sources["centralmacatuba/websocket-monitor"]) sources["centralmacatuba/websocket-monitor"] = "sem relays publicados";
  } else if (group === "core") {
    const core = await fetchUpptimeServices("core");
    services.push(...core);
    sources["centralmacatuba/status"] = "Upptime";
  } else if (group === "host") {
    services.push(...await fetchUpptimeServices("host"));
    sources["centralmacatuba/status-host"] = "Upptime";
  } else {
    services.push(...await fetchUpptimeServices("mcraft"));
    try {
      const monitorServices = await fetchMonitorServices();
      const observedRelays = selectP2PRelayServices(monitorServices);
      const relays = completeP2PRelayServices(monitorServices, "nenhum relay P2P foi publicado pelo monitor");
      services.push(...relays);
      sources["centralmacatuba/websocket-monitor"] = observedRelays.length ? "WebSocket Monitor status page" : "sem relays publicados";
    } catch (error) {
      sources["centralmacatuba/websocket-monitor"] = error instanceof Error ? error.message : "indisponível";
      for (const unknown of unknownP2PRelayServices(sources["centralmacatuba/websocket-monitor"] ?? "dados do monitor indisponíveis")) {
        if (!services.some((service) => service.id === unknown.id)) services.push(unknown);
      }
    }
  }
  return { group, overall: overallServiceState(services), services, sources };
}

export function registerStatusCommands(program: Command): void {
  program.command("status")
    .description(text("visão consolidada da disponibilidade dos serviços", "aggregated service availability overview"))
    .option("--group <group>", text("grupo: all, core, host ou mcraft", "group: all, core, host or mcraft"), "all")
    .option("--filter <term>", text("filtrar serviços por nome ou identificador", "filter services by name or ID"))
    .action(async (options: { group: string; filter?: string }) => {
      if (!["all", "core", "host", "mcraft"].includes(options.group)) throw new Error(text("O grupo deve ser all, core, host ou mcraft.", "Group must be all, core, host or mcraft."));
      const report = await collectStatus(options.group as StatusGroup);
      const services = options.filter ? filterServices(report.services, options.filter) : report.services;
      const result = { ...report, services, overall: overallServiceState(services) };
      const json = Boolean(program.opts().json);
      writeOutput(json ? result : `Central Macatuba · ${result.overall} · ${services.length} ${text("serviços", "services")}\n${render(services)}\n\n${text("Fontes", "Sources")}: ${Object.entries(result.sources).map(([name, value]) => `${name} (${value})`).join("; ")}`, { json });
      if (services.some((service) => service.state === "down")) process.exitCode = 1;
    });
}
