import { access } from "node:fs/promises";
import { constants } from "node:fs";
import { getConfigPath } from "../core/config.js";
import { writeOutput } from "../core/output.js";

export async function runDoctor(json = false): Promise<void> {
  const configPath = getConfigPath();
  let configDirectoryExists = true;
  try {
    await access(configPath, constants.F_OK);
  } catch {
    configDirectoryExists = false;
  }

  const report = {
    cli: "Central Macatuba CLI",
    node: {
      version: process.version,
      supported: Number(process.versions.node.split(".")[0]) >= 22,
    },
    platform: process.platform,
    architecture: process.arch,
    config: {
      path: configPath,
      exists: configDirectoryExists,
    },
  };

  writeOutput(json ? report : [
    `${report.cli}`,
    `Node.js: ${report.node.version} (${report.node.supported ? "supported" : "unsupported — Node.js 22+ is required"})`,
    `Platform: ${report.platform}/${report.architecture}`,
    `Config: ${report.config.path} (${report.config.exists ? "present" : "not created yet"})`,
  ].join("\n"), { json });

  if (!report.node.supported) process.exitCode = 1;
}
