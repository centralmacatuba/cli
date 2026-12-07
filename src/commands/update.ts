import { Command } from "commander";
import { spawnSync } from "node:child_process";
import packageJson from "../../package.json" with { type: "json" };
import { writeOutput } from "../core/output.js";
import { getCurrentLanguage } from "../core/i18n.js";
import { CliError } from "../core/errors.js";

const PACKAGE = "@centralmacatuba/cli";
type RegistryVersion = { version?: string };

function compareVersions(left: string, right: string): number {
  const parse = (value: string) => value.replace(/^v/, "").split(/[.+-]/).slice(0, 3).map((part) => Number.parseInt(part, 10) || 0);
  const a = parse(left), b = parse(right);
  for (let index = 0; index < 3; index += 1) {
    const difference = (a[index] ?? 0) - (b[index] ?? 0);
    if (difference) return difference;
  }
  return 0;
}

async function checkLatest() {
  const response = await fetch("https://registry.npmjs.org/@centralmacatuba%2fcli/latest", {
    headers: { accept: "application/json" }, redirect: "error",
    signal: AbortSignal.timeout(10_000), cache: "no-store",
  });
  if (response.status === 404) return { published: false, current: packageJson.version, latest: null, updateAvailable: false };
  if (!response.ok) throw new CliError(`Não foi possível consultar o npm (HTTP ${response.status}).`, 1);
  const data = await response.json() as RegistryVersion;
  if (typeof data.version !== "string") throw new CliError("O registro npm retornou uma versão inválida.", 1);
  return { published: true, current: packageJson.version, latest: data.version, updateAvailable: compareVersions(data.version, packageJson.version) > 0 };
}


async function installLatest(manager: string, json: boolean): Promise<void> {
  const report = await checkLatest();
  if (!report.published) throw new CliError("O pacote ainda não está publicado no npm.", 2);
  if (!["npm", "pnpm"].includes(manager)) throw new CliError("Use --manager npm ou --manager pnpm.", 2);
  if (!report.updateAvailable) {
    const result = { ...report, installed: false, message: "already up to date" };
    writeOutput(json ? result : `A CLI já está na versão mais recente (${report.current}).`, { json });
    return;
  }
  const args = manager === "npm"
    ? ["install", "--global", `${PACKAGE}@${report.latest}`]
    : ["add", "--global", `${PACKAGE}@${report.latest}`];
  const result = spawnSync(manager, args, { stdio: json ? ["ignore", "ignore", "inherit"] : "inherit", shell: false });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new CliError(`O gerenciador ${manager} encerrou com código ${result.status}.`, 1);
  const installed = { ...report, installed: true, manager };
  writeOutput(json ? installed : `CLI atualizada para ${report.latest} usando ${manager}.`, { json });
}

export function registerUpdateCommands(program: Command): void {
  const update = program.command("update").description("verificar ou instalar atualizações da CLI");
  update.command("check").description("consultar a versão publicada no npm")
    .action(async () => {
      const report = await checkLatest();
      const json = Boolean(update.optsWithGlobals().json);
      const pt = getCurrentLanguage() === "pt-BR";
      const message = !report.published
        ? (pt ? "O pacote ainda não está publicado no npm." : "The package has not been published to npm yet.")
        : report.updateAvailable
          ? (pt ? `Atualização disponível: ${report.current} → ${report.latest}.` : `Update available: ${report.current} → ${report.latest}.`)
          : (pt ? `A CLI já está na versão mais recente (${report.current}).` : `The CLI is up to date (${report.current}).`);
      writeOutput(json ? report : message, { json });
    });
  update.command("install").description("instalar a versão mais recente publicada")
    .option("--manager <manager>", "npm ou pnpm", "npm")
    .action(async (options: { manager: string }) => installLatest(options.manager, Boolean(update.optsWithGlobals().json)));

  program.command("self-update").description("atalho para instalar a versão mais recente da CLI")
    .option("--manager <manager>", "npm ou pnpm", "npm")
    .action(async (options: { manager: string }) => installLatest(options.manager, Boolean(program.optsWithGlobals().json)));
}
