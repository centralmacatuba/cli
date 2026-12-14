import { getConfigPath, getConfigValue, isSensitiveConfigKey, isSensitiveConfigValue, readConfig, setConfigValue, updateConfig, validateConfigFile } from "../core/config.js";
import { writeOutput } from "../core/output.js";
import { info } from "../core/logger.js";
import { getCurrentLanguage, translateText } from "../core/i18n.js";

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
  const safeValue = isSensitiveConfigKey(key) || isSensitiveConfigValue(value) ? "[REDACTED]" : value;
  writeOutput(json ? { key, value: safeValue } : safeValue, { json });
}

export async function setConfig(key: string, value: string, json = false): Promise<void> {
  const config = await updateConfig((latest) => setConfigValue(latest, key, value), key !== "profile");
  if (json) writeOutput({ key, value, profile: config.activeProfile }, { json: true });
  else info(getCurrentLanguage() === "pt-BR" ? `Configuração ${key} atualizada no perfil ${config.activeProfile}.` : `Updated ${key} in profile ${config.activeProfile}.`);
}

export async function listConfig(json = false, allProfiles = false): Promise<void> {
  const config = await readConfig();
  const profileNames = allProfiles ? Object.keys(config.profiles).sort() : [config.activeProfile];
  const profiles = profileNames.map((name) => {
    const values = Object.fromEntries(Object.entries(config.profiles[name] ?? {}).sort(([a], [b]) => a.localeCompare(b))
      .map(([key, value]) => [key, isSensitiveConfigKey(key) || isSensitiveConfigValue(value) ? "[REDACTED]" : value]));
    return { name, active: name === config.activeProfile, values };
  });
  const report = { path: getConfigPath(), activeProfile: config.activeProfile, language: config.language ?? "pt-BR", profiles };
  const pt = getCurrentLanguage() === "pt-BR";
  writeOutput(json ? report : [
    `${pt ? "Arquivo" : "Config file"}: ${report.path}`,
    `${pt ? "Perfil ativo" : "Active profile"}: ${report.activeProfile}`,
    `${pt ? "Idioma" : "Language"}: ${report.language}`,
    ...profiles.flatMap((profile) => [
      `[${profile.name}]${profile.active ? (pt ? " (ativo)" : " (active)") : ""}`,
      ...Object.entries(profile.values).map(([key, value]) => `  ${key} = ${value}`),
    ]),
  ].join("\n"), { json });
}

export async function validateConfig(json = false): Promise<void> {
  const report = await validateConfigFile();
  const pt = getCurrentLanguage() === "pt-BR";
  writeOutput(json ? report : [
    `${pt ? "Configuração" : "Configuration"}: ${report.valid ? (pt ? "válida" : "valid") : (pt ? "inválida" : "invalid")}`,
    `${pt ? "Arquivo" : "File"}: ${report.path}`,
    `${pt ? "Existe" : "Exists"}: ${report.exists ? (pt ? "sim" : "yes") : (pt ? "não (serão usados os padrões)" : "no (defaults will be used)")}`,
    `${pt ? "Perfis" : "Profiles"}: ${report.profileCount}`,
    ...report.issues.map((issue) => `- ${issue}`),
  ].join("\n"), { json });
  if (!report.valid) process.exitCode = 1;
}
