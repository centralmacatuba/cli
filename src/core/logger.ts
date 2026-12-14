import { translateText } from "./i18n.js";

export function info(message: string): void {
  if (process.env.CM_QUIET === "1") return;
  process.stderr.write(`${translateText(message)}\n`);
}

export function debug(message: string): void {
  if (process.env.CM_VERBOSE !== "1") return;
  process.stderr.write(`[debug] ${message}\n`);
}
