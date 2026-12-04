import { readConfig, writeConfig } from "../core/config.js";
import { getCurrentLanguage, normalizeLanguage, setCurrentLanguage, t, type CliLanguage } from "../core/i18n.js";
import { writeOutput } from "../core/output.js";
import { info } from "../core/logger.js";

export async function showLanguage(json = false): Promise<void> {
  const language = getCurrentLanguage();
  writeOutput(json ? { language, supported: ["pt-BR", "en"] } : `${t("language.current")}: ${language}`, { json });
}

export async function changeLanguage(value: string, json = false): Promise<void> {
  const language = normalizeLanguage(value);
  if (!language) throw new Error(t("language.invalid"));
  const config = await readConfig();
  config.language = language as CliLanguage;
  await writeConfig(config);
  setCurrentLanguage(language);
  if (json) writeOutput({ language, updated: true }, { json: true });
  else info(t("language.updated", { language }));
}
