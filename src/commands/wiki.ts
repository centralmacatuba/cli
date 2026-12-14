import { Command } from "commander";
import { CliError } from "../core/errors.js";
import { getCurrentLanguage } from "../core/i18n.js";
import { writeOutput } from "../core/output.js";

const API = "https://centralmacatuba.miraheze.org/w/api.php";
const SITE = "https://centralmacatuba.miraheze.org";
type JsonObject = Record<string, unknown>;

function text(pt: string, en: string): string {
  return getCurrentLanguage() === "pt-BR" ? pt : en;
}

function isObject(value: unknown): value is JsonObject {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function safeTerminalText(value: string): string {
  return value.replace(/[\u0000-\u001F\u007F-\u009F]/g, (character) =>
    character === "\n" || character === "\t" ? character : `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );
}

function decodeCodePoint(point: number): string {
  return Number.isInteger(point) && point >= 0 && point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff)
    ? String.fromCodePoint(point) : "";
}

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&#(\d+);/g, (_, digits: string) => decodeCodePoint(Number(digits)))
    .replace(/&#x([0-9a-f]+);/gi, (_, digits: string) => decodeCodePoint(Number.parseInt(digits, 16)))
    .replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'");
}

export function wikiHtmlToText(value: string): string {
  const plain = value
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr)\b[^>]*>/gi, "\n")
    .replace(/<[^>]*>/g, "");
  return safeTerminalText(decodeHtmlEntities(plain)
    .replace(/\n[ \t]+/g, "\n").replace(/\n{3,}/g, "\n\n").trim());
}

async function readBoundedJson(response: Response, maxBytes: number): Promise<unknown> {
  if (!response.body) throw new Error("Response body is unavailable.");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) { await reader.cancel(); throw new RangeError("Response body too large."); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
}

async function request(params: Record<string, string>): Promise<JsonObject> {
  const url = new URL(API);
  for (const [key, value] of Object.entries({ ...params, format: "json", formatversion: "2" })) url.searchParams.set(key, value);
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(12_000),
    });
  } catch {
    throw new CliError(text("Não foi possível acessar a API pública da Wiki Central Macatuba.", "Could not reach the public Central Macatuba Wiki API."), 1);
  }
  if (!response.ok) throw new CliError(text(`A Wiki respondeu HTTP ${response.status}.`, `The Wiki responded with HTTP ${response.status}.`), 1);
  let parsed: unknown;
  try { parsed = await readBoundedJson(response, 5 * 1024 * 1024); }
  catch { throw new CliError(text("A Wiki retornou uma resposta JSON inválida.", "The Wiki returned an invalid JSON response."), 1); }
  if (!isObject(parsed)) throw new CliError(text("A Wiki retornou uma estrutura JSON inválida.", "The Wiki returned an invalid JSON structure."), 1);
  if (parsed.error) throw new CliError(text("A API MediaWiki rejeitou a solicitação.", "The MediaWiki API rejected the request."), 1);
  return parsed;
}

function result(command: Command, value: unknown, human: string): void {
  const json = Boolean(command.optsWithGlobals().json);
  writeOutput(json ? value : safeTerminalText(human), { json });
}

export function parseWikiLimit(value: string): number {
  if (!/^\d+$/.test(value)) throw new CliError(text("O limite deve ser um número inteiro positivo.", "Limit must be a positive integer."), 2);
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) throw new CliError(text("O limite deve ser um número inteiro positivo.", "Limit must be a positive integer."), 2);
  return Math.min(parsed, 50);
}

export function createWikiNextCursor(continuation: unknown, prefix?: string): string | null {
  if (!isObject(continuation) || Object.keys(continuation).length === 0) return null;
  return encodeWikiCursor({ ...continuation, ...(prefix ? { prefix } : {}) });
}

export function encodeWikiCursor(value: unknown): string | null {
  if (!isObject(value) || Object.keys(value).length === 0) return null;
  return Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
}

export function decodeWikiCursor(value: string | undefined, kind: "pages" | "categories"): Record<string, string> {
  const allowedKeys = kind === "pages" ? ["continue", "apcontinue", "prefix"] : ["continue", "accontinue"];
  if (!value) return {};
  if (value.length > 4096) throw new CliError(text("Cursor inválido ou muito longo.", "Invalid or oversized cursor."), 2);
  let parsed: unknown;
  try { parsed = JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as unknown; }
  catch { throw new CliError(text("Cursor inválido. Use o cursor retornado pela listagem anterior.", "Invalid cursor. Use the cursor returned by the previous listing."), 2); }
  const requiredKey = allowedKeys.includes("apcontinue") ? "apcontinue" : "accontinue";
  if (!isObject(parsed) || !Object.hasOwn(parsed, requiredKey) || Object.keys(parsed).some((key) => !allowedKeys.includes(key))
    || Object.values(parsed).some((item) => typeof item !== "string")) {
    throw new CliError(text("Cursor incompatível com esta listagem.", "Cursor is not valid for this listing."), 2);
  }
  return parsed as Record<string, string>;
}

function queryObject(data: JsonObject): JsonObject {
  if (!isObject(data.query)) throw new CliError(text("A resposta da Wiki não contém os dados de consulta esperados.", "Wiki response is missing the expected query data."), 1);
  return data.query;
}

export function registerWikiCommands(program: Command): void {
  const wiki = program.command("wiki").description(text("consultar a documentação pública da Central Macatuba no MediaWiki", "browse the public Central Macatuba MediaWiki documentation"));

  wiki.command("status").description(text("consultar informações e disponibilidade da Wiki", "show Wiki information and availability"))
    .action(async function (this: Command) {
      const data = await request({ action: "query", meta: "siteinfo", siprop: "general|statistics" });
      const query = queryObject(data);
      const general = isObject(query.general) ? query.general : undefined;
      if (!general || typeof general.sitename !== "string") {
        throw new CliError(text("A Wiki retornou informações de site incompletas.", "The Wiki returned incomplete site information."), 1);
      }
      const statistics = isObject(query.statistics) ? query.statistics : undefined;
      const report = { available: true, site: general, statistics, api: API };
      result(this, report, `Wiki: ${String(general.sitename)}\n${text("Versão", "Version")}: ${String(general.generator ?? text("desconhecida", "unknown"))}\n${text("Artigos", "Articles")}: ${String(statistics?.articles ?? "—")}\n${SITE}`);
    });

  wiki.command("search").description(text("pesquisar páginas pelo título ou conteúdo", "search pages by title or content"))
    .argument("<term>", text("termo de pesquisa", "search term"))
    .option("--limit <number>", text("quantidade máxima de resultados", "maximum number of results"), "10")
    .action(async function (term: string, options: { limit: string }, command: Command) {
      const count = parseWikiLimit(options.limit);
      const data = await request({ action: "query", list: "search", srsearch: term, srlimit: String(count) });
      const query = queryObject(data);
      if (!Array.isArray(query.search)) throw new CliError(text("A Wiki retornou resultados de pesquisa em formato inválido.", "The Wiki returned an invalid search result format."), 1);
      const pages = query.search.filter(isObject);
      const items = pages.map((page) => {
        const title = typeof page.title === "string" ? page.title : text("Página sem título", "Untitled page");
        return {
        pageId: page.pageid, title, snippet: wikiHtmlToText(typeof page.snippet === "string" ? page.snippet : ""),
        url: `${SITE}/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`,
        timestamp: page.timestamp,
      };
      });
      result(command, { query: term, total: items.length, items }, items.map((item) => `- ${item.title}\n  ${item.snippet}\n  ${item.url}`).join("\n") || text("Nenhuma página encontrada.", "No pages found."));
    });

  wiki.command("page").description(text("consultar o conteúdo de uma página", "read a page"))
    .argument("<title>", text("título da página", "page title"))
    .action(async function (this: Command, title: string) {
      const data = await request({ action: "parse", page: title, prop: "displaytitle|text|revid" });
      if (!isObject(data.parse)) throw new CliError(text(`Página não encontrada: ${title}`, `Page not found: ${title}`), 2);
      const parsed = data.parse;
      const htmlValue = parsed.text;
      const html = typeof htmlValue === "string" ? htmlValue : isObject(htmlValue) ? String(htmlValue["*"] ?? "") : "";
      const displayTitle = wikiHtmlToText(String(parsed.displaytitle ?? parsed.title ?? title));
      const url = `${SITE}/wiki/${encodeURIComponent(String(parsed.title ?? title).replace(/ /g, "_"))}`;
      const content = wikiHtmlToText(html);
      const report = { title: displayTitle, page: parsed.title ?? title, revisionId: parsed.revid, url, content };
      result(this, report, `${displayTitle}\n${url}\n\n${content}`);
    });

  wiki.command("pages").description(text("listar páginas da Wiki", "list Wiki pages"))
    .option("--prefix <prefix>", text("filtrar por prefixo do título", "filter by title prefix"))
    .option("--limit <number>", text("quantidade máxima de resultados", "maximum number of results"), "20")
    .option("--cursor <cursor>", text("continuar uma listagem anterior", "continue a previous listing"))
    .action(async function (options: { prefix?: string; limit: string; cursor?: string }, command: Command) {
      const count = parseWikiLimit(options.limit);
      const continuation = decodeWikiCursor(options.cursor, "pages");
      const prefix = options.prefix ?? continuation.prefix;
      const apiContinuation = Object.fromEntries(Object.entries(continuation).filter(([key]) => key !== "prefix"));
      const data = await request({
        action: "query", list: "allpages", aplimit: String(count),
        ...(prefix ? { apprefix: prefix } : {}), ...apiContinuation,
      });
      const query = queryObject(data);
      if (!Array.isArray(query.allpages)) throw new CliError(text("A Wiki retornou uma listagem de páginas inválida.", "The Wiki returned an invalid page listing."), 1);
      const pages = query.allpages.filter(isObject);
      const items = pages.map((page) => {
        const title = typeof page.title === "string" ? page.title : text("Página sem título", "Untitled page");
        return { pageId: page.pageid, title, url: `${SITE}/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}` };
      });
      const nextCursor = createWikiNextCursor(data.continue, prefix);
      const human = items.map((item) => `- ${item.title} · ${item.url}`).join("\n") || text("Nenhuma página encontrada.", "No pages found.");
      result(command, { total: items.length, items, nextCursor }, human + (nextCursor ? `\nnextCursor: ${nextCursor}` : ""));
    });

  wiki.command("categories").description(text("listar categorias existentes na Wiki", "list Wiki categories"))
    .option("--limit <number>", text("quantidade máxima de resultados", "maximum number of results"), "30")
    .option("--cursor <cursor>", text("continuar uma listagem anterior", "continue a previous listing"))
    .action(async function (options: { limit: string; cursor?: string }, command: Command) {
      const count = parseWikiLimit(options.limit);
      const continuation = decodeWikiCursor(options.cursor, "categories");
      const data = await request({ action: "query", list: "allcategories", aclimit: String(count), acprop: "size", ...continuation });
      const query = queryObject(data);
      if (!Array.isArray(query.allcategories)) throw new CliError(text("A Wiki retornou uma listagem de categorias inválida.", "The Wiki returned an invalid category listing."), 1);
      const categories = query.allcategories.filter(isObject);
      const items = categories.map((category) => ({
        name: typeof category.category === "string" ? category.category : typeof category["*"] === "string" ? category["*"] : text("Categoria sem nome", "Unnamed category"),
        size: category.size, pages: typeof category.pages === "number" ? category.pages : typeof category.size === "number" ? category.size : 0, files: category.files,
      }));
      const nextCursor = encodeWikiCursor(data.continue);
      const human = items.map((item) => `- ${item.name} (${item.pages ?? 0} ${text("páginas", "pages")})`).join("\n") || text("Nenhuma categoria encontrada.", "No categories found.");
      result(command, { total: items.length, items, nextCursor }, human + (nextCursor ? `\nnextCursor: ${nextCursor}` : ""));
    });

  wiki.command("verify").description(text("verificar a API pública da Wiki e a capacidade de pesquisa", "verify the public Wiki API and search capability"))
    .action(async function (this: Command) {
      const [siteInfo, search] = await Promise.all([
        request({ action: "query", meta: "siteinfo", siprop: "general" }),
        request({ action: "query", list: "search", srsearch: "Central Macatuba", srlimit: "1" }),
      ]);
      const general = isObject(siteInfo.query) && isObject(siteInfo.query.general) ? siteInfo.query.general : undefined;
      const searchItems = isObject(search.query) && Array.isArray(search.query.search) ? search.query.search : undefined;
      const available = typeof general?.sitename === "string" && Array.isArray(searchItems);
      const report = { available, site: general?.sitename ?? null, searchAvailable: Array.isArray(searchItems), api: API };
      if (!available) throw new CliError(text("A verificação da Wiki falhou: uma ou mais respostas estão incompletas.", "Wiki verification failed: one or more responses are incomplete."), 1);
      result(this, report, text("API MediaWiki acessível; pesquisa respondendo.", "MediaWiki API and search are available."));
    });
}
