import { getCurrentLanguage, translateText } from "./i18n.js";
import { sanitizeTerminalText } from "./output.js";

export class CliError extends Error {
  constructor(message: string, readonly exitCode = 1) {
    super(message);
    this.name = "CliError";
  }
}

export function reportError(error: unknown): never {
  const rawMessage = error instanceof Error ? error.message : "An unexpected error occurred.";
  const prefix = getCurrentLanguage() === "pt-BR" ? "Erro" : "Error";
  process.stderr.write(`${prefix}: ${translateText(rawMessage)}\n`);
  process.exit(error instanceof CliError ? error.exitCode : 1);
}
