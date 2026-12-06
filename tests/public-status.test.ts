import { describe, expect, it } from "vitest";
import {
  filterServices, overallServiceState, parseUpptimeHistory,
  type PublicServiceStatus,
} from "../src/integrations/public-status.js";

describe("public status sources", () => {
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

  it("prioritizes outages and filters names without accent sensitivity", () => {
    const services: PublicServiceStatus[] = [
      { id: "forum", name: "Fórum", state: "operational", url: "https://example.test", source: "test", checkedAt: null, responseTimeMs: null },
      { id: "mcraft-p2p", name: "Mcraft P2P", state: "down", url: "wss://example.test", source: "test", checkedAt: null, responseTimeMs: null },
    ];
    expect(overallServiceState(services)).toBe("down");
    expect(filterServices(services, "forum")).toHaveLength(1);
    expect(filterServices(services, "mcraft")).toHaveLength(1);
  });
});
