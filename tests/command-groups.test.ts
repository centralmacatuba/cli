import { describe, expect, it, vi } from "vitest";
import { resolveMethod } from "../src/commands/api.js";
import { Command } from "commander";
import { generateCompletionScript, registerCompletionCommands } from "../src/commands/completion.js";
import { registerHostCommands } from "../src/commands/host.js";
import { buildNetworkQuery, completeP2PRelayServices, registerMcraftCommands } from "../src/commands/mcraft.js";
import { inspectMonitorDocuments, registerMonitorCommands } from "../src/commands/monitor.js";
import { registerStatusCommands } from "../src/commands/status.js";
import { compareVersions, registerUpdateCommands } from "../src/commands/update.js";
import { registerWikiCommands } from "../src/commands/wiki.js";
import { registerForumCommands } from "../src/commands/forum.js";
import { registerIntegrationsCommand, getIntegrations } from "../src/commands/integrations.js";
import { getCompletionCandidates } from "../src/commands/completion.js";
import { forumHtmlToText, forumSiteBasicInfo, parseForumLimit } from "../src/commands/forum.js";
import { decodeWikiCursor, encodeWikiCursor, parseWikiLimit, wikiHtmlToText } from "../src/commands/wiki.js";


describe("ecosystem command groups", () => {
  it("registers the global operational commands", () => {
    const program = new Command().option("--json");
    registerStatusCommands(program);
    registerMonitorCommands(program);
    registerCompletionCommands(program);
    registerUpdateCommands(program);
    expect(program.commands.map((command) => command.name())).toEqual(["status", "monitor", "completion", "update", "self-update"]);
  });

  it("uses shell mode for Windows package-manager command shims only", async () => {
    const { packageManagerUsesShell, createUpdateEnvironment } = await import("../src/commands/update.js");
    expect(packageManagerUsesShell("win32")).toBe(true);
    expect(packageManagerUsesShell("linux")).toBe(false);
    expect(packageManagerUsesShell("darwin")).toBe(false);
    expect(createUpdateEnvironment({ PATH: "/bin", CM_ID_PASSPHRASE: "secret", AWS_ACCESS_KEY_ID: "key", NPM_TOKEN: "token", DATABASE_URL: "postgres://user:pass@host/db", NPM_CONFIG_USERCONFIG: "/tmp/npmrc" })).toEqual({ PATH: "/bin", NPM_CONFIG_USERCONFIG: "/tmp/npmrc" });
  });

  it("derives nested API shell completion from the generated OpenAPI catalog", () => {
    expect(getCompletionCandidates(["api", "tempo"])).toContain("verify");
    expect(getCompletionCandidates(["api", "services"])).toContain("export");
    expect(getCompletionCandidates(["api", "servicos", "streaming", "live"])).toContain("verify");
  });

  it("registers Mcraft network, maps, mods and P2P without exposing Voice Chat", () => {
    const program = new Command().option("--json");
    registerMcraftCommands(program);
    const mcraft = program.commands.find((command) => command.name() === "mcraft")!;
    expect(mcraft.commands.map((command) => command.name())).toEqual(["network", "maps", "mods", "signal", "p2p"]);
    expect(mcraft.commands.find((command) => command.name() === "network")?.commands.map((command) => command.name()))
      .toEqual(["status", "list", "search", "get", "verify"]);
  });

  it("registers read-only HOST health and status commands", () => {
    const program = new Command().option("--json");
    registerHostCommands(program);
    const host = program.commands.find((command) => command.name() === "host")!;
    expect(host.commands.map((command) => command.name())).toEqual(["status", "doctor", "api"]);
    expect(host.commands.find((command) => command.name() === "api")?.commands.map((command) => command.name())).toEqual(["health"]);
  });
});

describe("Wiki and Forum command groups", () => {
  it("registers public read-only MediaWiki commands", () => {
    const program = new Command().option("--json");
    registerWikiCommands(program);
    const wiki = program.commands.find((command) => command.name() === "wiki")!;
    expect(wiki.commands.map((command) => command.name())).toEqual(["status", "search", "page", "pages", "categories", "verify"]);
  });

  it("registers public read-only Discourse commands", () => {
    const program = new Command().option("--json");
    registerForumCommands(program);
    const forum = program.commands.find((command) => command.name() === "forum")!;
    expect(forum.commands.map((command) => command.name())).toEqual(["status", "categories", "topics", "search", "topic", "verify"]);
  });

  it("generates contextual completion scripts for all supported shells", () => {
    for (const shell of ["bash", "zsh", "fish", "powershell"]) {
      const script = generateCompletionScript(shell);
      expect(script).toContain("wiki");
      expect(script).toContain("forum");
      expect(script).toContain("categories");
      expect(script).toContain("verify");
    }
    expect(generateCompletionScript("bash")).toContain("wiki pages");
    expect(generateCompletionScript("fish")).toContain("forum topics");
    const zsh = generateCompletionScript("zsh");
    expect(zsh).toContain("_cm() {");
    expect(zsh).toContain("compdef _cm cm centralmacatuba");
    expect(zsh).not.toMatch(/^local /m);
  });

  it("offers contextual completions for Wiki, Forum and nested commands", () => {
    expect(getCompletionCandidates(["language"])).toEqual(["set"]);
    expect(getCompletionCandidates(["version"])).toEqual([]);
    expect(getCompletionCandidates([])).toContain("wiki");
    expect(getCompletionCandidates([])).toContain("forum");
    expect(getCompletionCandidates(["wiki"])).toEqual(["status", "search", "page", "pages", "categories", "verify"]);
    expect(getCompletionCandidates(["wiki", "pages"])).toEqual(["--prefix", "--limit", "--cursor"]);
    expect(getCompletionCandidates(["forum"])).toEqual(["status", "categories", "topics", "search", "topic", "verify"]);
    expect(getCompletionCandidates(["forum", "topics"])).toEqual(["--category", "--limit"]);
    expect(getCompletionCandidates(["forum", "search", "Macatuba", "--limit", "10"])).toEqual(["--limit"]);
    expect(getCompletionCandidates(["mcraft", "network", "list", "--q", "proxy"])).toEqual(["--limit", "--q", "--software", "--available-only", "--cursor"]);
    expect(getCompletionCandidates(["wiki", "pages", "--prefix", "Central"])).not.toContain("forum");
    expect(getCompletionCandidates(["forum", "topic", "central-macatuba/42"])).toEqual([]);
    expect(getCompletionCandidates(["mcraft", "network"])).toContain("verify");
    expect(getCompletionCandidates(["mcraft", "network"])).toContain("search");
    expect(getCompletionCandidates(["mcraft", "network", "search"])).toContain("--cursor");
    expect(getCompletionCandidates(["integrations"])).toContain("--filter");
    expect(getCompletionCandidates(["integrations", "list"])).toContain("--filter");
    expect(getCompletionCandidates(["monitor"])).toContain("verify");
    expect(getCompletionCandidates([])).toContain("integrations");
    expect(getCompletionCandidates([])).toContain("self-update");
    expect(getCompletionCandidates(["config"])).toContain("validate");
    expect(getCompletionCandidates(["config"])).toContain("list");
  });
});

describe("CLI update SemVer comparison", () => {
  it("detects major, minor and patch updates", () => {
    expect(compareVersions("2.0.0", "1.9.9")).toBeGreaterThan(0);
    expect(compareVersions("1.3.0", "1.2.9")).toBeGreaterThan(0);
    expect(compareVersions("1.2.4", "1.2.3")).toBeGreaterThan(0);
    expect(compareVersions("1.2.3", "1.2.3")).toBe(0);
    expect(compareVersions("1.2.3+build.2", "1.2.3+build.1")).toBe(0);
  });

  it("orders prereleases below the corresponding stable release", () => {
    expect(compareVersions("1.2.3", "1.2.3-rc.1")).toBeGreaterThan(0);
    expect(compareVersions("1.2.3-rc.2", "1.2.3-rc.1")).toBeGreaterThan(0);
    expect(compareVersions("1.2.3-beta.1", "1.2.3")).toBeLessThan(0);
  });
});

describe("Mcraft P2P relay verification", () => {
  it("keeps missing expected relays unknown instead of silently passing", () => {
    const result = completeP2PRelayServices([
      { id: "mcraft-p2p", name: "Mcraft P2P", state: "operational", url: "wss://example.invalid", source: "test", checkedAt: new Date().toISOString(), stateSince: null, stale: false, responseTimeMs: 10 },
    ], "relay ausente");
    expect(result).toHaveLength(4);
    expect(result.find((service) => service.id === "mcraft-p2p")?.state).toBe("operational");
    expect(result.filter((service) => service.state === "unknown")).toHaveLength(3);
  });
});

describe("public API SDK method resolution", () => {
  it("resolves own namespace and method properties", () => {
    const client = { jornal: { pesquisar: async () => ({ ok: true }) } };
    expect(resolveMethod(client, "jornal", "pesquisar").callable).toBe(client.jornal.pesquisar);
  });

  it.each(["__proto__", "prototype", "constructor"])("rejects unsafe namespace segment %s", (segment) => {
    expect(() => resolveMethod({}, segment, "toString")).toThrow(/Invalid API namespace/);
    expect(() => resolveMethod({ safe: {} }, `safe.${segment}`, "run")).toThrow(/Invalid API namespace/);
  });

  it.each(["__proto__", "prototype", "constructor"])("rejects unsafe method segment %s", (method) => {
    expect(() => resolveMethod({ safe: {} }, "safe", method)).toThrow(/Invalid API namespace/);
  });

  it("rejects inherited namespaces and inherited methods", () => {
    const inherited = Object.create({ inherited: { run: async () => true } });
    expect(() => resolveMethod(inherited, "inherited", "run")).toThrow(/Unknown API namespace/);
    expect(() => resolveMethod({ safe: Object.create({ run: async () => true }) }, "safe", "run")).toThrow(/Unknown API namespace or method/);
  });
});

describe("Mcraft Network search", () => {
  it("maps search terms and filters to the public directory query", () => {
    const query = buildNetworkQuery({ limit: "250", q: "paper survival", software: "paper", availableOnly: true, cursor: "next-page" });
    expect(query.get("q")).toBe("paper survival");
    expect(query.get("limit")).toBe("100");
    expect(query.get("software")).toBe("paper");
    expect(query.get("available_only")).toBe("true");
    expect(query.get("cursor")).toBe("next-page");
  });

  it("uses the default limit when the supplied value is invalid", () => {
    expect(buildNetworkQuery({ limit: "invalid" }).get("limit")).toBe("20");
  });
});

describe("monitor verification", () => {
  it("accepts fresh, structurally valid public documents", () => {
    const now = Date.now();
    const generatedAt = new Date(now - 60_000).toISOString();
    const checks = inspectMonitorDocuments({
      status: { schemaVersion: 1, generatedAt, overallStatus: "operational", services: [{ id: "relay", name: "Relay", status: "operational", lastCheckedAt: generatedAt, latencyMs: 42 }] },
      history: { generatedAt, services: { relay: [[now - 60_000, 42]] } },
      incidents: { generatedAt, incidents: [] },
    }, {}, now);
    expect(checks).toHaveLength(3);
    expect(checks.every((check) => check.valid)).toBe(true);
  });

  it("rejects stale or malformed monitor documents", () => {
    const now = Date.now();
    const checks = inspectMonitorDocuments({
      status: { schemaVersion: 1, generatedAt: new Date(now - 60 * 60_000).toISOString(), overallStatus: "operational", services: [] },
      history: { generatedAt: new Date(now).toISOString(), services: { relay: ["invalid"] } },
      incidents: { generatedAt: new Date(now).toISOString(), incidents: {} },
    }, {}, now);
    expect(checks).toHaveLength(3);
    expect(checks.every((check) => !check.valid)).toBe(true);
  });

  it("rejects incomplete status, duplicate services, malformed incidents and invalid history ordering", () => {
    const now = Date.now();
    const generatedAt = new Date(now - 60_000).toISOString();
    const checks = inspectMonitorDocuments({
      status: {
        schemaVersion: 1, generatedAt, overallStatus: "operational",
        services: [
          { id: "relay", name: "Relay", status: "operational", lastCheckedAt: generatedAt, latencyMs: 10 },
          { id: "relay", name: "Duplicate", status: "operational", lastCheckedAt: generatedAt, latencyMs: 10 },
        ],
      },
      history: { generatedAt, services: { relay: [[now, 10], [now - 1_000, 11]] } },
      incidents: { generatedAt, incidents: [null] },
    }, {}, now);
    expect(checks).toHaveLength(3);
    expect(checks.every((check) => !check.valid)).toBe(true);
    expect(inspectMonitorDocuments({
      status: { schemaVersion: 1, generatedAt, services: [] },
    }, {}, now)[0]?.reason).toContain("overallStatus");
  });

  it("rejects malformed final history tuples and out-of-range timestamps", () => {
    const now = Date.now();
    const generatedAt = new Date(now - 60_000).toISOString();
    const checks = inspectMonitorDocuments({
      history: {
        generatedAt,
        services: {
          extra: [[now - 60_000, 12, "unexpected"]],
          invalidDate: [[Number.MAX_SAFE_INTEGER, 12]],
        },
      },
    }, {}, now);
    expect(checks.find((check) => check.document === "history")?.valid).toBe(false);
  });

  it("reports unavailable documents as failed checks", () => {
    const checks = inspectMonitorDocuments({}, { status: "HTTP 503" });
    expect(checks[0]).toMatchObject({ document: "status", valid: false, reason: "HTTP 503" });
  });
});

describe("integration inventory", () => {
  it("lists the known integrations and their access requirements", async () => {
    const program = new Command();
    registerIntegrationsCommand(program);
    const integrations = program.commands.find((command) => command.name() === "integrations");
    expect(integrations).toBeDefined();
    expect(getIntegrations().map((item) => item.id)).toEqual(expect.arrayContaining([
      "api", "cm-id", "upptime-core", "upptime-host", "websocket-monitor",
      "mcraft-network", "mcraft-catalogs", "mcraft-realtime", "host", "wiki", "forum",
    ]));
    expect(getIntegrations().find((item) => item.id === "cm-id")?.access).toBe("oidc");
    const stdout = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    try {
      await integrations!.parseAsync(["list"], { from: "user" });
      expect(stdout.mock.calls.map((call) => String(call[0])).join("")).toContain("Wiki");
      expect(stdout.mock.calls.map((call) => String(call[0])).join("")).toContain("Fórum");
    } finally { stdout.mockRestore(); }
    expect(getIntegrations().find((item) => item.id === "wiki")?.capabilities).toContain("status");
    expect(getIntegrations().find((item) => item.id === "forum")?.capabilities).toContain("status");
    expect(getIntegrations().find((item) => item.id === "mcraft-realtime")?.capabilities).toContain("p2p verify");
  });
});

describe("public Wiki and Forum input safety", () => {
  it("reads the documented Discourse site/basic-info.json response shape", () => {
    expect(forumSiteBasicInfo({ title: "Central Macatuba", description: "Public community" })).toMatchObject({
      title: "Central Macatuba", description: "Public community",
    });
    expect(() => forumSiteBasicInfo({ site: { title: "Legacy wrapper" } })).toThrow();
  });

  it("decodes decimal and hexadecimal HTML entities without passing terminal controls", () => {
    expect(wikiHtmlToText("Macatuba&#8217;s &#x1F30E;")).toBe("Macatuba’s 🌎");
    expect(forumHtmlToText("Forum&#8217;s &#x1F30E;\u001b[31m")).toBe("Forum’s 🌎\\u001b[31m");
  });

  it("round-trips MediaWiki continuation cursors and rejects cross-list cursors", () => {
    const cursor = encodeWikiCursor({ continue: "||", apcontinue: "Central Macatuba", prefix: "Central" });
    expect(cursor).toBeTruthy();
    expect(decodeWikiCursor(cursor ?? undefined, "pages")).toEqual({ continue: "||", apcontinue: "Central Macatuba", prefix: "Central" });
    expect(() => decodeWikiCursor(cursor ?? undefined, "categories")).toThrow();
  });

  it("rejects malformed limits instead of parsing numeric prefixes", () => {
    for (const invalid of ["10abc", "1.5", "0", "-2", ""]) {
      expect(() => parseForumLimit(invalid)).toThrow();
      expect(() => parseWikiLimit(invalid)).toThrow();
    }
    expect(parseForumLimit("100")).toBe(50);
    expect(parseWikiLimit("25")).toBe(25);
  });
});
