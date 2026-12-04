#!/usr/bin/env node
import { Command } from "commander";
import pc from "picocolors";
import packageJson from "../package.json" with { type: "json" };
import { runDoctor } from "./commands/doctor.js";
import {
  apiHealth,
  apiSearchJornal,
  apiSearchMapa,
  apiSearchServices,
  apiServices,
  apiVerifyTempo,
} from "./commands/api.js";
import { getConfig, setConfig, showConfigPath } from "./commands/config.js";
import { reportError } from "./core/errors.js";
import { loginToCmId, logoutFromCmId, whoAmICmId } from "./auth/oidc.js";

const version = packageJson.version;
const program = new Command();

program
  .name("centralmacatuba")
  .description("Official command-line interface for the Central Macatuba ecosystem")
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

api
  .command("health")
  .description("check the public API health endpoint")
  .action(async () => apiHealth(program.opts().json));

const services = api.command("services").description("list and search public services");
services.action(async () => apiServices(program.opts().json));
services
  .command("search")
  .description("search public services")
  .argument("<term>", "search term")
  .action(async (term: string) => apiSearchServices(term, program.opts().json));

api
  .command("jornal")
  .description("query public Jornal content")
  .command("search")
  .description("search public Jornal content")
  .argument("<term>", "search term")
  .action(async (term: string) => apiSearchJornal(term, program.opts().json));

api
  .command("tempo")
  .description("query public weather data")
  .command("verify")
  .description("verify public weather data")
  .action(async () => apiVerifyTempo(program.opts().json));

api
  .command("mapa")
  .description("query public map entries")
  .command("search")
  .description("search public map entries")
  .argument("<term>", "search term")
  .action(async (term: string) => apiSearchMapa(term, program.opts().json));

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
  $ centralmacatuba api health
  $ centralmacatuba id login
  $ centralmacatuba id whoami
  $ centralmacatuba api services
  $ centralmacatuba api jornal search Macatuba
  $ centralmacatuba config path
  $ centralmacatuba config set api.baseUrl https://api.example.invalid
  $ centralmacatuba config get api.baseUrl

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
