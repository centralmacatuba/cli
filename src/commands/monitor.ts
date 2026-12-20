import { Command } from "commander";
import { writeOutput } from "../core/output.js";
import { getCurrentLanguage } from "../core/i18n.js";
import { fetchMonitorDocument, fetchMonitorServices, isMonitorStatusDocument } from "../integrations/public-status.js";


const MONITOR_MAX_AGE_MS = 45 * 60_000;
type MonitorDocumentName = "status" | "history" | "incidents";
type MonitorVerifyCheck = { document: MonitorDocumentName; valid: boolean; generatedAt: string | null; reason?: string };

/** Validate public monitor documents without treating missing data as healthy. */
export function inspectMonitorDocuments(
  documents: Partial<Record<MonitorDocumentName, unknown>>,
  errors: Partial<Record<MonitorDocumentName, string>> = {},
  now = Date.now(),
): MonitorVerifyCheck[] {
  return (["status", "history", "incidents"] as const).map((name) => {
    const fail = (reason: string, generatedAt: string | null = null): MonitorVerifyCheck =>
      ({ document: name, valid: false, generatedAt, reason });
    if (errors[name]) return fail(errors[name]!);
    const value = documents[name];
    if (!value || typeof value !== "object" || Array.isArray(value)) return fail("documento ausente ou inválido");
    const document = value as Record<string, unknown>;
    const generatedAt = typeof document.generatedAt === "string" ? document.generatedAt : null;
    if (!generatedAt) return fail("campo generatedAt ausente");
    const timestamp = Date.parse(generatedAt);
    if (!Number.isFinite(timestamp)) return fail("generatedAt inválido", generatedAt);
    if (timestamp > now) return fail("documento possui data futura", generatedAt);
    if (now - timestamp > MONITOR_MAX_AGE_MS) return fail("documento desatualizado (mais de 45 minutos)", generatedAt);
    if (name === "status") {
      if (document.schemaVersion !== 1 || !Array.isArray(document.services)) return fail("schemaVersion ou services incompatível", generatedAt);
      if (typeof document.overallStatus !== "string" || !["operational", "degraded", "down", "maintenance", "unknown", "disabled"].includes(document.overallStatus)) {
        return fail("overallStatus ausente ou inválido", generatedAt);
      }
      const ids = new Set<string>();
      const invalid = document.services.some((service) => {
        if (!service || typeof service !== "object" || Array.isArray(service)) return true;
        const item = service as Record<string, unknown>;
        if (typeof item.id !== "string" || !item.id.trim() || ids.has(item.id)) return true;
        ids.add(item.id);
        const checkedAt = item.lastCheckedAt;
        const checkedTimestamp = typeof checkedAt === "string" ? Date.parse(checkedAt) : Number.NaN;
        const latency = item.latencyMs;
        return typeof item.name !== "string" || !item.name.trim()
          || !["operational", "degraded", "down", "maintenance", "unknown", "disabled"].includes(String(item.status))
          || !(checkedAt === null || (typeof checkedAt === "string" && Number.isFinite(checkedTimestamp) && Number.isFinite(new Date(checkedTimestamp).getTime())))
          || !(latency === null || (typeof latency === "number" && Number.isFinite(latency) && latency >= 0));
      });
      if (invalid) return fail("um ou mais serviços possuem estrutura inválida ou IDs duplicados", generatedAt);
    } else if (name === "history") {
      const series = document.services;
      if (!series || typeof series !== "object" || Array.isArray(series)) return fail("services não é um objeto", generatedAt);
      const invalid = Object.values(series as Record<string, unknown>).some((samples) => {
        if (!Array.isArray(samples)) return true;
        let previous = Number.NEGATIVE_INFINITY;
        return samples.some((sample) => {
          if (!Array.isArray(sample) || sample.length !== 2
            || typeof sample[0] !== "number" || !Number.isSafeInteger(sample[0])
            || !Number.isFinite(new Date(sample[0]).getTime())
            || typeof sample[1] !== "number" || !Number.isFinite(sample[1])
            || sample[0] <= previous) return true;
          previous = sample[0];
          return false;
        });
      });
      if (invalid) return fail("uma ou mais séries de histórico possuem amostras inválidas", generatedAt);
    } else if (!Array.isArray(document.incidents)
      || document.incidents.some((incident) => !incident || typeof incident !== "object" || Array.isArray(incident))) {
      return fail("incidents deve ser uma lista de objetos", generatedAt);
    }
    return { document: name, valid: true, generatedAt };
  });
}

function text(pt: string, en: string): string {
  return getCurrentLanguage() === "pt-BR" ? pt : en;
}

export function registerMonitorCommands(program: Command): void {
  const monitor = program.command("monitor").description(text("consultar o monitor de integridade dos relays WebSocket", "inspect WebSocket relay monitoring"));

  monitor.command("verify").description(text(
    "verificar disponibilidade, estrutura e atualização dos documentos públicos",
    "verify availability, structure and freshness of public monitor documents",
  )).action(async () => {
    const names: MonitorDocumentName[] = ["status", "history", "incidents"];
    const documents: Partial<Record<MonitorDocumentName, unknown>> = {};
    const errors: Partial<Record<MonitorDocumentName, string>> = {};
    await Promise.all(names.map(async (name) => {
      try { documents[name] = await fetchMonitorDocument<unknown>(name, (document) =>
          inspectMonitorDocuments({ [name]: document }, {}, Date.now()).find((check) => check.document === name)?.valid === true,
        ); }
      catch (error) { errors[name] = error instanceof Error ? error.message : "request failed"; }
    }));
    const checks = inspectMonitorDocuments(documents, errors);
    const valid = checks.every((check) => check.valid);
    const report = { service: "WebSocket Monitor", valid, checks };
    const json = Boolean(monitor.optsWithGlobals().json);
    writeOutput(json ? report : checks.map((check) =>
      `- ${check.document}: ${check.valid ? "válido e atualizado" : check.reason ?? "inválido"}`,
    ).join("\n"), { json });
    if (!valid) process.exitCode = 1;
  });

  monitor.command("status").description(text("consultar o estado geral do WebSocket Monitor", "read the WebSocket Monitor overall state"))
    .action(async () => {
      const document = await fetchMonitorDocument<{ generatedAt: string; overallStatus: string; services: unknown[] }>("status", isMonitorStatusDocument);
      const generatedAt = Date.parse(document.generatedAt);
      const generatedStale = !Number.isFinite(generatedAt) || generatedAt > Date.now() || Date.now() - generatedAt > 45 * 60_000;
      const serviceStale = document.services.length === 0 || document.services.some((service) => {
        const item = service as { lastCheckedAt?: string | null; staleAfterMs?: number; status?: string };
        const checkedAt = item.lastCheckedAt;
        const timestamp = checkedAt ? Date.parse(checkedAt) : Number.NaN;
        const staleAfter = Number.isFinite(item.staleAfterMs) && (item.staleAfterMs ?? 0) > 0
          ? Math.min(item.staleAfterMs!, 24 * 60 * 60_000)
          : 45 * 60_000;
        return item.status === "disabled" ? false : item.status === "unknown" || !Number.isFinite(timestamp) || timestamp > Date.now() || Date.now() - timestamp > staleAfter;
      });
      const stale = generatedStale || serviceStale;
      const report = { ...document, overallStatus: stale ? "unknown" : document.overallStatus, stale, freshness: stale ? "stale-or-invalid" : "fresh" };
      const json = Boolean(monitor.optsWithGlobals().json);
      writeOutput(json ? report : `WebSocket Monitor: ${report.overallStatus}${stale ? ` (${text("dados desatualizados", "stale data")})` : ""}\n${text("Gerado em", "Generated at")}: ${document.generatedAt}\n${text("Serviços", "Services")}: ${document.services.length}\nhttps://websocket.centralmacatuba.qzz.io`, { json });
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
      writeOutput(json ? document : incidents.map((incident) => `- [${String(incident.state ?? "unknown")}] ${String(incident.title ?? text("Incidente", "Incident"))} · ${String(incident.startedAt ?? "")} · ${String(incident.url ?? "")}`).join("\n") || text("Nenhum incidente registrado.", "No incidents recorded."), { json });
    });
  monitor.command("history").description(text("resumir o histórico de verificações por serviço", "summarize check history by service"))
    .option("--service <id>", text("filtrar por identificador do serviço", "filter by service ID"))
    .action(async (options: { service?: string }) => {
      const document = await fetchMonitorDocument<{ generatedAt: string; services: Record<string, number[][]> }>("history");
      const entries = Object.entries(document.services ?? {}).filter(([id]) => !options.service || id === options.service)
        .map(([id, samples]) => {
          const last = Array.isArray(samples) ? samples[samples.length - 1] : undefined;
          const timestamp = Array.isArray(last) && typeof last[0] === "number" && Number.isSafeInteger(last[0])
            && Number.isFinite(new Date(last[0]).getTime()) ? new Date(last[0]).toISOString() : null;
          return { id, checks: Array.isArray(samples) ? samples.length : 0, lastSampleAt: timestamp };
        });
      const json = Boolean(monitor.optsWithGlobals().json);
      writeOutput(json ? { generatedAt: document.generatedAt, services: entries } : entries.map((item) => `- ${item.id}: ${item.checks} ${text("amostras", "samples")}; ${text("última", "latest")}: ${item.lastSampleAt ?? text("sem dados", "no data")}`).join("\n"), { json });
    });
}
