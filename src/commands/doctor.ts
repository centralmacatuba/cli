import { access } from "node:fs/promises";
import { constants } from "node:fs";
import { getConfigPath } from "../core/config.js";
import { writeOutput } from "../core/output.js";
import { getCurrentLanguage } from "../core/i18n.js";

export async function runDoctor(json = false): Promise<void> {
  const configPath = getConfigPath();
  let configFileExists = true;
  try {
    await access(configPath, constants.F_OK);
  } catch {
    configFileExists = false;
  }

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
    },
  };

  const pt = getCurrentLanguage() === "pt-BR";
  writeOutput(json ? report : [
    report.cli,
    `Node.js: ${report.node.version} (${report.node.supported ? (pt ? "compatível" : "supported") : (pt ? "incompatível — é necessário Node.js 22.22.2+" : "unsupported — Node.js 22+ is required")})`,
    `${pt ? "Plataforma" : "Platform"}: ${report.platform}/${report.architecture}`,
    `${pt ? "Configuração" : "Config"}: ${report.config.path} (${report.config.exists ? (pt ? "presente" : "present") : (pt ? "ainda não criada" : "not created yet")})`,
  ].join("\n"), { json });

  if (!report.node.supported) process.exitCode = 1;
}
