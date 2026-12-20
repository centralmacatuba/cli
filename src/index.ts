#!/usr/bin/env node
import { Command } from "commander";
import pc from "picocolors";
import packageJson from "../package.json" with { type: "json" };
import { runDoctor } from "./commands/doctor.js";
import { listConfig, validateConfig } from "./commands/config.js";
import { registerIntegrationsCommand } from "./commands/integrations.js";
import { sanitizeTerminalText, writeOutput } from "./core/output.js";
import { apiCalendarGenerate, apiEndpoints, apiRequest, apiServicesExport, API_COMMANDS } from "./commands/api.js";
import { getConfig, setConfig, showConfigPath } from "./commands/config.js";
import { showLanguage, changeLanguage } from "./commands/language.js";
import { reportError } from "./core/errors.js";
import { apiMethodDescription, loadLanguage, t } from "./core/i18n.js";
import type { ApiOperation } from "./generated/api-operations.js";
import { loginToCmId, logoutFromCmId, whoAmICmId, statusCmId, verifyCmIdConfiguration } from "./auth/oidc.js";
import { registerStatusCommands } from "./commands/status.js";
import { registerMonitorCommands } from "./commands/monitor.js";
import { registerMcraftCommands } from "./commands/mcraft.js";
import { registerHostCommands } from "./commands/host.js";
import { registerCompletionCommands } from "./commands/completion.js";
import { registerUpdateCommands } from "./commands/update.js";
import { registerWikiCommands } from "./commands/wiki.js";
import { registerForumCommands } from "./commands/forum.js";

try { await loadLanguage(); } catch (error) { reportError(error); }

const version = packageJson.version;
const program = new Command();

program
  .name("centralmacatuba")
  .description(t("cli.description"))
  .version(version, "-v, --version", t("cli.version"))
  .option("--json", t("option.json"))
  .option("--profile <name>", t("option.profile"))
  .option("--verbose", t("option.verbose"))
  .option("--quiet", t("option.quiet"))
  .option("--no-color", t("option.noColor"));


program.command("version").description(t("version.description"))
  .action(() => { writeOutput(program.opts().json ? { name: packageJson.name, version } : version, { json: Boolean(program.opts().json) }); });

program.hook("preAction", (command) => {
  const options = command.optsWithGlobals();
  if (typeof options.profile === "string") process.env.CM_PROFILE = options.profile;
  if (options.verbose) process.env.CM_VERBOSE = "1";
  if (options.quiet) process.env.CM_QUIET = "1";
});

const language = program.command("language").description(t("language.description"));
language.action(async () => showLanguage(program.opts().json));
language.command("set")
  .description(t("language.description"))
  .argument("<language>", t("language.help"))
  .action(async (value: string) => changeLanguage(value, program.opts().json));

const identity = program.command("id").description(t("id.description"));
identity.command("login").description(t("id.login"))
  .action(async () => loginToCmId(program.opts().json));
identity.command("whoami").description(t("id.whoami"))
  .action(async () => whoAmICmId(program.opts().json));
identity.command("logout").description(t("id.logout"))
  .option("--local-only", t("id.logoutLocalOnly"))
  .action(async (options: { localOnly?: boolean }) => logoutFromCmId(program.opts().json, options.localOnly === true));
identity.command("status").description(t("id.status"))
  .action(async () => statusCmId(program.opts().json));
identity.command("verify").description(t("id.verify"))
  .action(async () => verifyCmIdConfiguration(program.opts().json));

const api = program.command("api").description(t("api.description"));
const healthAlias = ensureCommand(api, "health").description(t("api.health"));
healthAlias.action(async () => { await apiRequest("health", "verificar", {}, program.opts().json); });
api.command("status").description(t("api.status"))
  .action(async () => { await apiRequest("health", "verificar", {}, program.opts().json); });
const servicosAlias = ensureCommand(api, "servicos").description(t("api.services"));
servicosAlias.action(async () => { await apiRequest("servicos", "verificar", { funcao: "tudo" }, program.opts().json); });
api.command("endpoints").description(t("api.endpoints")).action(() => { apiEndpoints(program.opts().json); });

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
    if (separator <= 0) throw new Error(t("api.invalidParam", { value: entry }));
    const key = entry.slice(0, separator);
    const raw = entry.slice(separator + 1);
    if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(key)) throw new Error(t("api.invalidParamName", { key }));
    result[key] = raw;
  }
  return result;
}

function validateRequiredApiParameters(item: ApiOperation, query: Record<string, string | number | boolean>): void {
  const missing = item.parameters
    .filter((parameter) => parameter.required)
    .filter((parameter) => query[parameter.name] === undefined || String(query[parameter.name]).trim() === "")
    .map((parameter) => `${parameter.in}:${parameter.name}`);
  if (missing.length > 0) {
    throw new Error(`Missing required API parameter(s) for ${item.command}: ${missing.join(", ")}. Use --param <key=value>.`);
  }
}

const apiOperations: readonly ApiOperation[] = API_COMMANDS;
for (const item of apiOperations) {
  const segments = item.command.split(" ");
  const methodName = segments.pop()!;
  let parent = api;
  for (const segment of segments) parent = ensureCommand(parent, segment);
  const description = `${apiMethodDescription(item.method)} — ${item.path}`;
  const command = ensureCommand(parent, methodName).description(description);

  if (item.namespace === "calendario" && item.method === "gerar") {
    command
      .option("--year <year>", t("api.calendarYear"), (value: string) => Number(value))
      .option("--format <format>", t("api.calendarFormat"), "json")
      .option("--return <blob|url>", t("api.calendarReturn"))
      .option("--output <file>", t("api.calendarOutput"))
      .option("--param <key=value>", t("api.param"), collectParam, [])
      .action(async (options: { year?: number; format: string; return?: string; output?: string; param?: string[] }) => {
        if (!["json", "pdf", "png"].includes(options.format)) throw new Error(t("api.invalidFormat"));
        if (options.return !== undefined && !["blob", "url"].includes(options.return)) throw new Error(t("api.invalidReturn"));
        if (options.return === "url" && options.format === "json") throw new Error(t("api.returnUrlRequiresBinary"));
        const query = parseParams(options.param);
        if (options.year !== undefined) query.ano = options.year;
        query.formato = options.format;
        if (options.return !== undefined) query.retorno = options.return;
        validateRequiredApiParameters(item, query);
        await apiCalendarGenerate(query, options.output, program.opts().json);
      });
    continue;
  }

  if ((item.namespace === "jornal" || item.namespace === "mapa" || item.namespace === "servicos") && item.method === "pesquisar") {
    const requiredQuery = item.parameters.some((parameter) => parameter.in === "query" && parameter.name === "q" && parameter.required);
    command.argument("[term]", t("api.term"));
    command
      .option("--param <key=value>", t("api.param"), collectParam, [])
      .option("--output <file>", t("api.output"))
      .action(async (term: string | undefined, options: { param?: string[]; output?: string }) => {
        const query = parseParams(options.param);
        if (term) query.q = term;
        validateRequiredApiParameters(item, query);
        await apiRequest(item.namespace, item.method, query, program.opts().json, {}, options.output);
      });
  } else {
    command
      .option("--param <key=value>", t("api.param"), collectParam, [])
      .option("--notifications-granted", t("api.notifications"))
      .option("--output <file>", t("api.output"))
      .action(async (options: { param?: string[]; notificationsGranted?: boolean; output?: string }) => {
        const query = parseParams(options.param);
        validateRequiredApiParameters(item, query);
        await apiRequest(
          item.namespace,
          item.method,
          query,
          program.opts().json,
          { sosPermissionGranted: options.notificationsGranted === true },
          options.output,
        );
      });
  }
}

// Backwards-compatible English alias for the services catalogue.
const services = api.command("services").description(t("services.description"));
services.command("export")
  .description(t("services.export"))
  .requiredOption("-o, --output <file>", t("api.output"))
  .option("--param <key=value>", t("api.param"), collectParam, [])
  .action(async (options: { output: string; param?: string[] }) => {
    await apiServicesExport(options.output, parseParams(options.param), program.opts().json);
  });
services.option("--output <file>", t("api.output"))
  .action(async (options: { output?: string }) => { await apiRequest("servicos", "verificar", { funcao: "tudo" }, program.opts().json, {}, options.output); });
services.command("list")
  .description(t("services.list"))
  .option("--param <key=value>", t("api.param"), collectParam, [])
  .option("--output <file>", t("api.output"))
  .action(async (options: { param?: string[]; output?: string }) => { await apiRequest("servicos", "verificar", { funcao: "tudo", ...parseParams(options.param) }, program.opts().json, {}, options.output); });
services.command("search")
  .description(t("services.search"))
  .argument("<term>", t("api.term"))
  .option("--param <key=value>", t("api.param"), collectParam, [])
  .option("--output <file>", t("api.output"))
  .action(async (term: string, options: { param?: string[]; output?: string }) => { await apiRequest("servicos", "pesquisar", { q: term, ...parseParams(options.param) }, program.opts().json, {}, options.output); });

program.command("doctor").description(t("doctor.description"))
  .option("--fix", t("doctor.fix"))
  .action(async (options: { fix?: boolean }) => runDoctor(Boolean(program.opts().json), options.fix === true));

const config = program.command("config").description(t("config.description"));
config.command("path").description(t("config.path"))
  .action(async () => showConfigPath(program.opts().json));
config.command("get").description(t("config.get"))
  .argument("<key>", t("config.key"))
  .action(async (key: string) => getConfig(key, program.opts().json));
config.command("list").description(t("config.list"))
  .option("--all-profiles", t("config.allProfiles"))
  .action(async (options: { allProfiles?: boolean }) => listConfig(Boolean(config.optsWithGlobals().json), options.allProfiles === true));
config.command("validate").description(t("config.validate"))
  .action(async () => validateConfig(Boolean(config.optsWithGlobals().json)));
config.command("set").description(t("config.set"))
  .argument("<key>", t("config.key"))
  .argument("<value>", t("config.value"))
  .action(async (key: string, value: string) => setConfig(key, value, program.opts().json));

registerIntegrationsCommand(program);
registerStatusCommands(program);
registerMonitorCommands(program);
registerMcraftCommands(program);
registerHostCommands(program);
registerCompletionCommands(program);
registerUpdateCommands(program);
registerWikiCommands(program);
registerForumCommands(program);

const helpExamples = t("examples.title");
const helpAlias = t("examples.alias");
program.addHelpText("after", `
${helpExamples}
  $ centralmacatuba doctor       # ${t("examples.doctor")}
  $ centralmacatuba doctor --fix
  $ centralmacatuba integrations
  $ centralmacatuba self-update
  $ centralmacatuba version
  $ centralmacatuba api endpoints # ${t("examples.apiEndpoints")}
  $ centralmacatuba api health verify # ${t("examples.apiHealth")}
  $ centralmacatuba api jornal search --param q=Macatuba # ${t("examples.journal")}
  $ centralmacatuba api calendario generate --year 2026 --format pdf # ${t("examples.calendar")}
  $ centralmacatuba api mapa search Macatuba # ${t("examples.map")}
  $ centralmacatuba api sos list-alerts --notifications-granted # ${t("examples.sos")}
  $ centralmacatuba id login     # ${t("examples.id")}
  $ centralmacatuba id status
  $ centralmacatuba id verify
  $ centralmacatuba status
  $ centralmacatuba mcraft maps list
  $ centralmacatuba mcraft network list
  $ centralmacatuba host status
  $ centralmacatuba monitor incidents
  $ centralmacatuba wiki search Macatuba
  $ centralmacatuba forum topics --limit 10
  $ centralmacatuba completion bash
  $ centralmacatuba update check
  $ centralmacatuba config path  # ${t("examples.config")}
  $ centralmacatuba config list
  $ centralmacatuba config validate
  $ centralmacatuba language set en # change CLI language

${helpAlias}
  $ cm doctor
  $ cm config path
`);

function localizeHelp(command: Command): void {
  command.helpOption("-h, --help", t("help.option"));
  const originalHelpInformation = command.helpInformation.bind(command);
  command.helpInformation = () => {
    let help = originalHelpInformation();
    help = help.replace(/^Usage:/m, `${t("help.usage")}:`);
    help = help.replace(/^Options:/m, `${t("help.options")}:`);
    help = help.replace(/^Commands:/m, `${t("help.commands")}:`);
    help = help.replace(/^Arguments:/m, `${t("help.arguments")}:`);
    return help;
  };
  for (const child of command.commands) localizeHelp(child);
}

localizeHelp(program);

program.configureOutput({
  writeErr: (str) => {
    const safe = sanitizeTerminalText(str);
    return process.stderr.write(program.opts().color === false ? safe : pc.red(safe));
  },
});

try {
  await program.parseAsync(process.argv);
} catch (error) {
  reportError(error);
}
