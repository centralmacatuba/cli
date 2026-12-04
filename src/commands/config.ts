import { getConfigPath, getConfigValue, readConfig, setConfigValue, writeConfig } from "../core/config.js";
import { writeOutput } from "../core/output.js";
import { info } from "../core/logger.js";
import { translateText } from "../core/i18n.js";

export async function showConfigPath(json = false): Promise<void> {
  const path = getConfigPath();
  writeOutput(json ? { path } : path, { json });
}

export async function getConfig(key: string, json = false): Promise<void> {
  const config = await readConfig();
  const value = getConfigValue(config, key);
  if (value === undefined) {
    process.stderr.write(`${translateText(`Configuration key not set: ${key}`)}\n`);
    process.exitCode = 1;
    return;
  }
  writeOutput(json ? { key, value } : value, { json });
}

export async function setConfig(key: string, value: string, json = false): Promise<void> {
  const config = setConfigValue(await readConfig(), key, value);
  await writeConfig(config, undefined, key !== "profile");
  if (json) writeOutput({ key, value, profile: config.activeProfile }, { json: true });
  else info(`Updated ${key} in profile ${config.activeProfile}.`);
}
