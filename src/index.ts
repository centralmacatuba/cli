#!/usr/bin/env node
import { Command } from "commander";
import pc from "picocolors";
import { version } from "../package.json" with { type: "json" };
import { runDoctor } from "./commands/doctor.js";
import { getConfig, setConfig, showConfigPath } from "./commands/config.js";
import { reportError } from "./core/errors.js";

const program = new Command();

program
  .name("cm")
  .description("Official command-line interface for the Central Macatuba ecosystem")
  .version(version, "-v, --version", "display the CLI version")
  .option("--json", "output machine-readable JSON")
  .option("--no-color", "disable colored output");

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
  $ cm doctor
  $ cm config path
  $ cm config set api.baseUrl https://api.example.invalid
  $ cm config get api.baseUrl
`);

program.configureOutput({
  writeErr: (str) => process.stderr.write(program.opts().color === false ? str : pc.red(str)),
});

try {
  await program.parseAsync(process.argv);
} catch (error) {
  reportError(error);
}
