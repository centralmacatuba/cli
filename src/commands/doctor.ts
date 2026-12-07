import { access } from "node:fs/promises";
import { constants } from "node:fs";
import { ensureConfigFile, getConfigPath, validateConfigFile } from "../core/config.js";
import { writeOutput } from "../core/output.js";
import { getCurrentLanguage } from "../core/i18n.js";

export async function runDoctor(json = false, fix = false): Promise<void> {
  const configPath = getConfigPath();
  let fixed = false;
  if (fix) fixed = await ensureConfigFile(configPath);
  const configValidation = await validateConfigFile(configPath);
  const configFileExists = configValidation.exists;

  const report = {
    cli: "Central Macatuba CLI",
    node: {
      version: process.version,
      supported: (() => { const [major = 0, minor = 0, patch = 0] = process.versions.node.split(".").map(Number); return major > 22 || (major === 22 && (minor > 22 || (minor === 22 && patch >= 2))); })(),
    },
    platform: process.platform,
    architecture: process.arch,
    config: {
      path: configPath,
      exists: configFileExists,
      valid: configValidation.valid,
      issues: configValidation.issues,
      fixed,
    },
  };

  const pt = getCurrentLanguage() === "pt-BR";
  writeOutput(json ? report : [
    report.cli,
    `Node.js: ${report.node.version} (${report.node.supported ? (pt ? "compatível" : "supported") : (pt ? "incompatível — é necessário Node.js 22.22.2+" : "unsupported — Node.js 22+ is required")})`,
    `${pt ? "Plataforma" : "Platform"}: ${report.platform}/${report.architecture}`,
    `${pt ? "Configuração" : "Config"}: ${report.config.path} (${report.config.exists ? (pt ? "presente" : "present") : (pt ? "ainda não criada" : "not created yet")})`,
    `${pt ? "Validação" : "Validation"}: ${report.config.valid ? (pt ? "válida" : "valid") : (pt ? "inválida" : "invalid")}`,
    ...(fixed ? [pt ? "Arquivo de configuração padrão criado." : "Default configuration file created."] : []),
    ...report.config.issues,
  ].join("\n"), { json });

  if (!report.node.supported || !report.config.valid) process.exitCode = 1;
}
