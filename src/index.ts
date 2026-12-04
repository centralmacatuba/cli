#!/usr/bin/env node
import { Command } from "commander";
import pc from "picocolors";
import packageJson from "../package.json" with { type: "json" };
import { runDoctor } from "./commands/doctor.js";
import { apiCalendarGenerate, apiEndpoints, apiRequest, API_COMMANDS } from "./commands/api.js";
import { getConfig, setConfig, showConfigPath } from "./commands/config.js";
import { reportError } from "./core/errors.js";
import { loginToCmId, logoutFromCmId, whoAmICmId } from "./auth/oidc.js";

const version = packageJson.version;
const program = new Command();

program
  .name("centralmacatuba")
  .description("Command-line interface for the independent Central Macatuba project")
  .version(version, "-v, --version", "display the CLI version")
  .option("--json", "output machine-readable JSON")
  .option("--profile <name>", "use a named configuration profile")
  .option("--verbose", "enable diagnostic logging")
  .option("--quiet", "suppress non-essential informational messages")
  .option("--no-color", "disable colored output");

program.hook("preAction", (command) => {
  const options = command.optsWithGlobals();
  if (typeof options.profile === "string") process.env.CM_PROFILE = options.profile;
  if (options.verbose) process.env.CM_VERBOSE = "1";
  if (options.quiet) process.env.CM_QUIET = "1";
});

const identity = program.command("id").description("authenticate with Central Macatuba ID");
identity
  .command("login")
  .description("sign in using OAuth Device Authorization")
  .action(async () => loginToCmId(program.opts().json));
identity
  .command("whoami")
  .description("show the authenticated CM ID account")
  .action(async () => whoAmICmId(program.opts().json));
identity
  .command("logout")
  .description("remove the local CM ID session and request token revocation")
  .action(async () => logoutFromCmId(program.opts().json));

const api = program.command("api").description("use the public Central Macatuba API through the official SDK");
const healthAlias = ensureCommand(api, "health").description("public API health check");
healthAlias.action(async () => { await apiRequest("health", "verificar", {}, program.opts().json); });
api.command("status").description("check public API availability (health alias)")
  .action(async () => { await apiRequest("health", "verificar", {}, program.opts().json); });
const servicosAlias = ensureCommand(api, "servicos").description("public services catalogue");
servicosAlias.action(async () => { await apiRequest("servicos", "verificar", { funcao: "tudo" }, program.opts().json); });
api
  .command("endpoints")
  .description("list every public endpoint exposed by the installed SDK")
  .action(() => apiEndpoints(true));

function ensureCommand(parent: Command, name: string): Command {
  const existing = parent.commands.find((candidate) => candidate.name() === name);
  return existing ?? parent.command(name);
}

function collectParam(value: string, previous: string[] = []): string[] {
  return [...previous, value];
}

function parseParams(entries: string[] = []): Record<string, string | number | boolean> {
  const result: Record<string, string | number | boolean> = {};
  for (const entry of entries) {
    const separator = entry.indexOf("=");
    if (separator <= 0) throw new Error(`Invalid --param "${entry}". Use key=value.`);
    const key = entry.slice(0, separator);
    const raw = entry.slice(separator + 1);
    if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(key)) throw new Error(`Invalid API parameter name: ${key}`);
    if (raw === "true" || raw === "false") result[key] = raw === "true";
    else if (raw.trim() !== "" && Number.isFinite(Number(raw))) result[key] = Number(raw);
    else result[key] = raw;
  }
  return result;
}

for (const item of API_COMMANDS) {
  const segments = item.command.split(" ");
  const methodName = segments.pop()!;
  let parent = api;
  for (const segment of segments) parent = ensureCommand(parent, segment);
  const description = `${item.method} — ${item.path}`;
  const command = ensureCommand(parent, methodName).description(description);

  if (item.namespace === "calendario" && item.method === "gerar") {
    command
      .option("--year <year>", "calendar year", (value: string) => Number(value))
      .option("--format <format>", "json, pdf or png", "json")
      .option("--output <file>", "save the generated calendar to a new file")
      .option("--param <key=value>", "additional API query parameter (repeatable)", collectParam, [])
      .action(async (options: { year?: number; format: string; output?: string; param?: string[] }) => {
        if (!["json", "pdf", "png"].includes(options.format)) throw new Error("--format must be json, pdf or png.");
        const query = parseParams(options.param);
        if (options.year !== undefined) query.ano = options.year;
        query.formato = options.format;
        await apiCalendarGenerate(query, options.output, program.opts().json);
      });
    continue;
  }

  if ((item.namespace === "jornal" || item.namespace === "mapa" || item.namespace === "servicos") && item.method === "pesquisar") {
    command.argument("[term]", "optional search term");
    command
      .option("--param <key=value>", "API query parameter (repeatable)", collectParam, [])
      .action(async (term: string | undefined, options: { param?: string[] }) => {
        const query = parseParams(options.param);
        if (term) query.q = term;
        await apiRequest(item.namespace, item.method, query, program.opts().json);
      });
  } else {
    command
      .option("--param <key=value>", "API query parameter (repeatable)", collectParam, [])
      .option("--notifications-granted", "send the explicit SOS notification consent header")
      .option("--output <file>", "save the JSON response to a new file")
      .action(async (options: { param?: string[]; notificationsGranted?: boolean; output?: string }) => {
        await apiRequest(
          item.namespace,
          item.method,
          parseParams(options.param),
          program.opts().json,
          { sosPermissionGranted: options.notificationsGranted === true },
          options.output,
        );
      });
  }
}

// Backwards-compatible English alias for the services catalogue.
const services = api.command("services").description("English alias for the public services catalogue");
services.command("export")
  .description("export the full public services catalogue as JSON")
  .requiredOption("-o, --output <file>", "new JSON file path")
  .option("--param <key=value>", "additional API query parameter (repeatable)", collectParam, [])
  .action(async (options: { output: string; param?: string[] }) => {
    await apiRequest("servicos", "verificar", { funcao: "tudo", ...parseParams(options.param) }, true, {}, options.output);
  });
services.action(async () => { await apiRequest("servicos", "verificar", { funcao: "tudo" }, program.opts().json); });
services
  .command("list")
  .description("list public services")
  .option("--param <key=value>", "API query parameter (repeatable)", collectParam, [])
  .action(async (options: { param?: string[] }) => { await apiRequest("servicos", "verificar", { funcao: "tudo", ...parseParams(options.param) }, program.opts().json); });
services
  .command("search")
  .description("search public services")
  .argument("<term>", "search term")
  .option("--param <key=value>", "additional API query parameter (repeatable)", collectParam, [])
  .action(async (term: string, options: { param?: string[] }) => { await apiRequest("servicos", "pesquisar", { q: term, ...parseParams(options.param) }, program.opts().json); });

program
  .command("doctor")
  .description("check the local runtime and CLI environment")
  .action(async () => runDoctor(program.opts().json));

const config = program.command("config").description("inspect and manage local CLI configuration");
config
  .command("path")
  .description("print the configuration file path")
  .action(async () => showConfigPath(program.opts().json));
config
  .command("get")
  .description("read a configuration value")
  .argument("<key>", "configuration key")
  .action(async (key: string) => getConfig(key, program.opts().json));
config
  .command("set")
  .description("set a non-secret configuration value")
  .argument("<key>", "configuration key")
  .argument("<value>", "configuration value")
  .action(async (key: string, value: string) => setConfig(key, value, program.opts().json));

program.addHelpText("after", `
Examples:
  $ centralmacatuba doctor
  $ centralmacatuba api endpoints
  $ centralmacatuba api health verify
  $ centralmacatuba api jornal search --param q=Macatuba
  $ centralmacatuba api calendario generate --year 2026 --format pdf
  $ centralmacatuba api mapa search --param min_lat=-22.6 --param min_lng=-49.6 --param max_lat=-22.4 --param max_lng=-49.4
  $ centralmacatuba api sos list-alerts --notifications-granted
  $ centralmacatuba id login
  $ centralmacatuba config path

Alias:
  $ cm doctor
  $ cm config path
`);

program.configureOutput({
  writeErr: (str) => process.stderr.write(program.opts().color === false ? str : pc.red(str)),
});

try {
  await program.parseAsync(process.argv);
} catch (error) {
  reportError(error);
}
