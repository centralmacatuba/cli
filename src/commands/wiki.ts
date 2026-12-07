import { Command } from "commander";
import { CliError } from "../core/errors.js";
import { writeOutput } from "../core/output.js";

const API = "https://centralmacatuba.miraheze.org/w/api.php";
const SITE = "https://centralmacatuba.miraheze.org";

type JsonObject = Record<string, unknown>;

async function request(params: Record<string, string>): Promise<JsonObject> {
  const url = new URL(API);
  for (const [key, value] of Object.entries({ ...params, format: "json", formatversion: "2" })) url.searchParams.set(key, value);
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(12_000),
      cache: "no-store",
    });
  } catch {
    throw new CliError("Não foi possível acessar a API pública da Wiki Central Macatuba.", 1);
  }
  if (!response.ok) throw new CliError(`A Wiki respondeu HTTP ${response.status}.`, 1);
  const data = await response.json() as JsonObject;
  if (data.error && typeof data.error === "object") {
    const info = data.error as JsonObject;
    throw new CliError(`Erro MediaWiki ${String(info.code ?? "")}: ${String(info.info ?? "solicitação recusada")}`, 1);
  }
  return data;
}

function htmlToText(value: string): string {
  return value
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr)\b[^>]*>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\\d+);/g, (_, code: string) => { const point = Number(code); return Number.isInteger(point) && point >= 0 && point <= 0x10ffff ? String.fromCodePoint(point) : ""; })
    .replace(/\n[ \t]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function result(command: Command, value: unknown, human: string): void {
  writeOutput(command.optsWithGlobals().json ? value : human, { json: Boolean(command.optsWithGlobals().json) });
}

function boundedLimit(value: string): number {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed < 1) throw new CliError("O limite deve ser um número positivo.", 2);
  return Math.min(parsed, 50);
}

export function registerWikiCommands(program: Command): void {
  const wiki = program.command("wiki").description("consultar a documentação pública da Central Macatuba no MediaWiki");

  wiki.command("status").description("consultar informações e disponibilidade da Wiki")
    .action(async function (this: Command) {
      const data = await request({ action: "query", meta: "siteinfo", siprop: "general|statistics" });
      const query = data.query as JsonObject;
      const general = query.general as JsonObject;
      const statistics = query.statistics as JsonObject | undefined;
      const report = { available: true, site: general, statistics, api: API };
      result(this, report, `Wiki: ${String(general.sitename ?? "Central Macatuba")}\nVersão: ${String(general.generator ?? "desconhecida")}\nArtigos: ${String(statistics?.articles ?? "—")}\n${SITE}`);
    });

  wiki.command("search").description("pesquisar páginas pelo título ou conteúdo")
    .argument("<term>", "termo de pesquisa")
    .option("--limit <number>", "quantidade máxima de resultados", "10")
    .action(async function (term: string, options: { limit: string }, command: Command) {
      const data = await request({ action: "query", list: "search", srsearch: term, srlimit: String(boundedLimit(options.limit)) });
      const pages = ((data.query as JsonObject)?.search ?? []) as JsonObject[];
      const items = pages.map((page) => ({
        pageId: page.pageid, title: page.title, snippet: htmlToText(String(page.snippet ?? "")),
        url: `${SITE}/wiki/${encodeURIComponent(String(page.title ?? "").replace(/ /g, "_"))}`,
        timestamp: page.timestamp,
      }));
      result(command, { query: term, total: items.length, items }, items.map((item) => `- ${item.title}\n  ${item.snippet}\n  ${item.url}`).join("\n") || "Nenhuma página encontrada.");
    });

  wiki.command("page").description("consultar o conteúdo de uma página")
    .argument("<title>", "título da página")
    .action(async function (this: Command, title: string) {
      const data = await request({ action: "parse", page: title, prop: "displaytitle|text|revid" });
      const parsed = data.parse as JsonObject | undefined;
      if (!parsed) throw new CliError(`Página não encontrada: ${title}`, 2);
      const htmlValue = parsed.text;
      const html = typeof htmlValue === "string" ? htmlValue : htmlValue && typeof htmlValue === "object" ? String((htmlValue as JsonObject)["*"] ?? "") : "";
      const displayTitle = String(parsed.displaytitle ?? parsed.title ?? title);
      const url = `${SITE}/wiki/${encodeURIComponent(String(parsed.title ?? title).replace(/ /g, "_"))}`;
      const content = htmlToText(html);
      const report = { title: displayTitle, page: parsed.title ?? title, revisionId: parsed.revid, url, content };
      result(this, report, `${displayTitle}\n${url}\n\n${content}`);
    });

  wiki.command("pages").description("listar páginas da Wiki")
    .option("--prefix <prefix>", "filtrar por prefixo do título")
    .option("--limit <number>", "quantidade máxima de resultados", "20")
    .action(async function (options: { prefix?: string; limit: string }, command: Command) {
      const data = await request({
        action: "query", list: "allpages", aplimit: String(boundedLimit(options.limit)),
        ...(options.prefix ? { apprefix: options.prefix } : {}),
      });
      const pages = ((data.query as JsonObject)?.allpages ?? []) as JsonObject[];
      const items = pages.map((page) => ({ pageId: page.pageid, title: page.title, url: `${SITE}/wiki/${encodeURIComponent(String(page.title ?? "").replace(/ /g, "_"))}` }));
      result(command, { total: items.length, items, continuation: data.continue ?? null }, items.map((item) => `- ${item.title} · ${item.url}`).join("\n") || "Nenhuma página encontrada.");
    });

  wiki.command("categories").description("listar categorias existentes na Wiki")
    .option("--limit <number>", "quantidade máxima de resultados", "30")
    .action(async function (options: { limit: string }, command: Command) {
      const data = await request({ action: "query", list: "allcategories", aclimit: String(boundedLimit(options.limit)) });
      const categories = ((data.query as JsonObject)?.allcategories ?? []) as JsonObject[];
      const items = categories.map((category) => ({ name: category.category ?? category["*"], size: category.size, pages: category.pages, files: category.files }));
      result(command, { total: items.length, items, continuation: data.continue ?? null }, items.map((item) => `- ${item.name} (${item.pages ?? 0} páginas)`).join("\n") || "Nenhuma categoria encontrada.");
    });

  wiki.command("verify").description("verificar a API pública da Wiki e a capacidade de pesquisa")
    .action(async function (this: Command) {
      const [siteInfo, search] = await Promise.all([
        request({ action: "query", meta: "siteinfo", siprop: "general" }),
        request({ action: "query", list: "search", srsearch: "Central Macatuba", srlimit: "1" }),
      ]);
      const report = { available: true, site: (siteInfo.query as JsonObject)?.general, searchAvailable: Array.isArray((search.query as JsonObject)?.search), api: API };
      result(this, report, "API MediaWiki acessível; consulta de pesquisa respondendo.");
    });
}
