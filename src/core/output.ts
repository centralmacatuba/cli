import { translateText } from "./i18n.js";

export interface OutputOptions {
  json?: boolean;
}

export function sanitizeTerminalText(value: string): string {
  return value.replace(/[\\u0000-\\u001F\\u007F-\\u009F]/g, (character) =>
    `\\\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );
}

export function writeOutput(value: unknown, options: OutputOptions = {}): void {
  if (options.json) {
    process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
    return;
  }
  if (typeof value === "string") {
    process.stdout.write(`${translateText(value)}\n`);
    return;
  }
  process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
}
