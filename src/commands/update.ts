import { Command } from "commander";
import { spawnSync } from "node:child_process";
import packageJson from "../../package.json" with { type: "json" };
import { sanitizeTerminalText, writeOutput } from "../core/output.js";
import { getCurrentLanguage } from "../core/i18n.js";
import { CliError } from "../core/errors.js";

const PACKAGE = "@centralmacatuba/cli";
type RegistryVersion = { version?: string };

export function createUpdateEnvironment(source: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const sanitized: NodeJS.ProcessEnv = {};
  for (const [key, value] of Object.entries(source)) {
    if (value === undefined) continue;
    const normalized = key.toUpperCase();
    if (/(?:^|_)(?:KEY|TOKEN|SECRET|PASSWORD|PASSPHRASE|CREDENTIAL|AUTH|AUTHORIZATION)(?:_|$)/.test(normalized)) continue;
    if (/(?:DATABASE|DB|REDIS|POSTGRES|MYSQL|MONGO).*(?:URL|URI)$/.test(normalized)) continue;
    sanitized[key] = value;
  }
  return sanitized;
}

export function packageManagerUsesShell(platform = process.platform): boolean {
  return platform === "win32";
}

export function compareVersions(left: string, right: string): number {
  const parse = (value: string) => {
    const match = value.trim().replace(/^v/, "").match(/^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/);
    if (!match) throw new CliError(`Versão SemVer inválida: ${value}`, 1);
    return { core: match.slice(1, 4).map(Number), prerelease: match[4]?.split(".") ?? null };
  };
  const a = parse(left), b = parse(right);
  for (let index = 0; index < 3; index += 1) {
    const difference = a.core[index]! - b.core[index]!;
    if (difference) return difference;
  }
  if (a.prerelease === null) return b.prerelease === null ? 0 : 1;
  if (b.prerelease === null) return -1;
  for (let index = 0; index < Math.max(a.prerelease.length, b.prerelease.length); index += 1) {
    const av = a.prerelease[index], bv = b.prerelease[index];
    if (av === undefined) return -1;
    if (bv === undefined) return 1;
    if (av === bv) continue;
    const an = /^\d+$/.test(av), bn = /^\d+$/.test(bv);
    if (an && bn) return Number(av) - Number(bv);
    if (an !== bn) return an ? -1 : 1;
    return av < bv ? -1 : 1;
  }
  return 0;
}

async function checkLatest() {
  const response = await fetch("https://registry.npmjs.org/@centralmacatuba%2fcli/latest", {
    headers: { accept: "application/json" }, redirect: "error",
    signal: AbortSignal.timeout(10_000),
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
  const childEnv = createUpdateEnvironment(process.env);
  const result = spawnSync(manager, args, {
    stdio: json ? "pipe" : "inherit",
    encoding: "utf8",
    shell: packageManagerUsesShell(),
    env: childEnv,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    const diagnostic = [result.stderr, result.stdout].map((value) => String(value ?? "").trim())
      .filter(Boolean).join("\\n").slice(0, 4_000);
    if (json && diagnostic) process.stderr.write(`${sanitizeTerminalText(diagnostic)}\\n`);
    const message = getCurrentLanguage() === "pt-BR"
      ? `O gerenciador ${manager} encerrou com código ${result.status}.`
      : `${manager} exited with code ${result.status}.`;
    throw new CliError(message, 1);
  }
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
