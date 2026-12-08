import { describe, expect, it } from "vitest";
import {
  completeP2PRelayServices, filterServices, isMonitorStatusDocument, isMcraftUpptimeSite, overallServiceState, parseUpptimeHistory, parseUpptimeSites, unknownP2PRelayServices,
  type PublicServiceStatus,
} from "../src/integrations/public-status.js";

describe("public status sources", () => {
  it("discovers newly added Upptime monitors from the live config and ignores commented entries", () => {
    const sites = parseUpptimeSites(`owner: centralmacatuba
repo: status
sites:
  - name: "Site principal"
    url: https://centralmacatuba.qzz.io
    slug: principal
  - name: "Novo serviço"
    url: https://novo.centralmacatuba.qzz.io
    slug: novo-servico
#  - name: "Monitor desativado"
#    url: https://off.example.test
#    slug: desativado
`);
    expect(sites.map((site) => site.id)).toEqual(["principal", "novo-servico"]);
    expect(sites[1]).toMatchObject({ name: "Novo serviço", url: "https://novo.centralmacatuba.qzz.io" });
  });

  it("does not expose secret variable names and separates Mcraft monitors", () => {
    const sites = parseUpptimeSites(`sites:
  - name: FTP web
    url: $FILEMANAGER_URL
    slug: ftpupload-web
  - name: Central Macatuba - Mcraft
    url: https://mcraft.centralmacatuba.qzz.io
    slug: mcraft
`);
    expect(sites[0]!.url).toBe("URL definida por secret no Upptime");
    expect(isMcraftUpptimeSite(sites[0]!)).toBe(false);
    expect(isMcraftUpptimeSite(sites[1]!)).toBe(true);
  });
  it("parses Upptime history and preserves the last check timestamp", () => {
    const now = Date.parse("2026-12-06T12:00:00.000Z");
    const parsed = parseUpptimeHistory(
      "url: https://example.test\nstatus: up\ncode: 200\nresponseTime: 143\nlastUpdated: 2026-12-06T11:58:00.000Z\n",
      { id: "example", name: "Example", url: "https://example.test" },
      "test",
      now,
    );
    expect(parsed.state).toBe("operational");
    expect(parsed.responseTimeMs).toBe(143);
    expect(parsed.checkedAt).toBe("2026-12-06T11:58:00.000Z");
  });

  it("marks old Upptime samples unknown rather than reporting stale uptime as live", () => {
    const now = Date.parse("2026-12-06T12:00:00.000Z");
    const parsed = parseUpptimeHistory(
      "status: up\nresponseTime: 100\nlastUpdated: 2026-12-06T10:00:00.000Z\n",
      { id: "example", name: "Example", url: "https://example.test" },
      "test",
      now,
    );
    expect(parsed.state).toBe("unknown");
    expect(parsed.reason).toContain("desatualizados");
  });

  it("marks future Upptime samples unknown", () => {
    const now = Date.parse("2026-12-06T12:00:00.000Z");
    const parsed = parseUpptimeHistory("status: up\nlastUpdated: 2026-12-06T12:01:00.000Z\n", { id: "future", name: "Future", url: "https://example.test" }, "test", now);
    expect(parsed.state).toBe("unknown");
  });

  it("classifies a recorded outage as down", () => {
    const now = Date.parse("2026-12-06T12:00:00.000Z");
    const parsed = parseUpptimeHistory(
      "status: down\nresponseTime: 0\nlastUpdated: 2026-12-06T11:59:00.000Z\n",
      { id: "example", name: "Example", url: "https://example.test" },
      "test",
      now,
    );
    expect(parsed.state).toBe("down");
  });

  it("completes partial relay monitor documents with unknown expected relays", () => {
    const partial = [{
      id: "mcraft-p2p", name: "Mcraft P2P", state: "operational" as const,
      url: "wss://example.test", source: "test", checkedAt: new Date().toISOString(), responseTimeMs: 20,
    }];
    const completed = completeP2PRelayServices(partial, "not published");
    expect(completed.map((service) => service.id)).toEqual([
      "mcraft-p2p", "mcraft-p2p-peerjs", "eaglercraft-relay", "eaglercraft-wisp",
    ]);
    expect(completed.slice(1).every((service) => service.state === "unknown")).toBe(true);
    expect(completeP2PRelayServices([], "empty").every((service) => service.state === "unknown")).toBe(true);
    expect(unknownP2PRelayServices("offline")).toHaveLength(4);
  });

  it("rejects malformed monitor service records before using a replica", () => {
    const base = {
      schemaVersion: 1,
      generatedAt: new Date().toISOString(),
      overallStatus: "operational",
      services: [{
        id: "mcraft-p2p", name: "Mcraft P2P", status: "operational",
        lastCheckedAt: new Date().toISOString(), latencyMs: 10,
      }],
    };
    expect(isMonitorStatusDocument(base)).toBe(true);
    expect(isMonitorStatusDocument({ ...base, services: [] })).toBe(false);
    expect(isMonitorStatusDocument({ ...base, services: [null] })).toBe(false);
    expect(isMonitorStatusDocument({ ...base, services: [{ ...base.services[0]!, id: "" }] })).toBe(false);
    expect(isMonitorStatusDocument({ ...base, services: [base.services[0]!, base.services[0]!] })).toBe(false);
  });

  it("prioritizes outages and filters names without accent sensitivity", () => {
    const services: PublicServiceStatus[] = [
      { id: "community-service", name: "Fórum", state: "operational", url: "https://example.test", source: "test", checkedAt: null, responseTimeMs: null },
      { id: "mcraft-p2p", name: "Mcraft P2P", state: "down", url: "wss://example.test", source: "test", checkedAt: null, responseTimeMs: null },
    ];
    expect(overallServiceState(services)).toBe("down");
    expect(overallServiceState([services[0]!])).toBe("operational");
    expect(filterServices(services, "forum")).toHaveLength(1);
    expect(filterServices(services, "mcraft")).toHaveLength(1);
  });
});
