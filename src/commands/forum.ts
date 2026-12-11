import { Command } from "commander";
import { CliError } from "../core/errors.js";
import { getCurrentLanguage } from "../core/i18n.js";
import { writeOutput } from "../core/output.js";

const BASE = "https://centralmacatuba.discourse.group";
const MAX_TOPIC_POSTS = 200;
type JsonObject = Record<string, unknown>;
type QueryValue = string | string[];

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

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&#(\d+);/g, (_, digits: string) => decodeCodePoint(Number(digits)))
    .replace(/&#x([0-9a-f]+);/gi, (_, digits: string) => decodeCodePoint(Number.parseInt(digits, 16)))
    .replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'");
}

function decodeCodePoint(point: number): string {
  return Number.isInteger(point) && point >= 0 && point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff)
    ? String.fromCodePoint(point) : "";
}

export function forumHtmlToText(value: string): string {
  return safeTerminalText(decodeHtmlEntities(value
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<(br|\/p|\/div|\/li|\/h[1-6])\b[^>]*>/gi, "\n")
    .replace(/<[^>]*>/g, "")
  ).replace(/\n{3,}/g, "\n\n").trim());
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

async function request(path: string, params: Record<string, QueryValue> = {}, signal?: AbortSignal): Promise<JsonObject> {
  const url = new URL(path, BASE);
  for (const [key, value] of Object.entries(params)) {
    if (Array.isArray(value)) for (const item of value) url.searchParams.append(key, item);
    else url.searchParams.set(key, value);
  }
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { accept: "application/json" },
      redirect: "error",
      signal: signal ?? AbortSignal.timeout(12_000),
    });
  } catch {
    throw new CliError(text("Não foi possível acessar a API pública do Fórum Central Macatuba.", "Could not reach the public Central Macatuba Forum API."), 1);
  }
  if (!response.ok) throw new CliError(text(`O Discourse respondeu HTTP ${response.status}.`, `Discourse responded with HTTP ${response.status}.`), 1);
  let parsed: unknown;
  try { parsed = await readBoundedJson(response, 5 * 1024 * 1024); }
  catch { throw new CliError(text("O Discourse retornou uma resposta JSON inválida.", "Discourse returned an invalid JSON response."), 1); }
  if (!isObject(parsed)) throw new CliError(text("O Discourse retornou uma estrutura JSON inválida.", "Discourse returned an invalid JSON structure."), 1);
  if (typeof parsed.error === "string" || (Array.isArray(parsed.errors) && parsed.errors.length > 0)) {
    throw new CliError(text("O Discourse rejeitou a solicitação.", "Discourse rejected the request."), 1);
  }
  return parsed;
}

function output(command: Command, value: unknown, human: string): void {
  const json = Boolean(command.optsWithGlobals().json);
  writeOutput(json ? value : safeTerminalText(human), { json });
}

export function parseForumLimit(value: string): number {
  if (!/^\d+$/.test(value)) throw new CliError(text("O limite deve ser um número inteiro positivo.", "Limit must be a positive integer."), 2);
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) throw new CliError(text("O limite deve ser um número inteiro positivo.", "Limit must be a positive integer."), 2);
  return Math.min(parsed, 50);
}

function objectArray(value: unknown): JsonObject[] {
  return Array.isArray(value) ? value.filter(isObject) : [];
}

function categoriesFrom(data: JsonObject): JsonObject[] {
  const list = isObject(data.category_list) ? data.category_list : {};
  const found: JsonObject[] = [];
  const seen = new Set<number>();
  const visit = (value: unknown): void => {
    for (const item of objectArray(value)) {
      const id = Number(item.id);
      if (Number.isSafeInteger(id) && !seen.has(id)) { seen.add(id); found.push(item); }
      visit(item.subcategory_list);
    }
  };
  visit(list.categories);
  visit(list.subcategory_list);
  visit(data.categories);
  return found;
}

function categoryName(topic: JsonObject, categories: Map<number, string> = new Map()): string | undefined {
  if (typeof topic.category_name === "string" && topic.category_name.trim()) return topic.category_name;
  const id = Number(topic.category_id);
  return Number.isSafeInteger(id) ? categories.get(id) : undefined;
}

function absoluteUrl(value: unknown, fallback: string): string {
  if (typeof value !== "string" || !value.trim()) return fallback;
  try { return new URL(value, BASE).toString(); } catch { return fallback; }
}

function topicSummary(topic: JsonObject, categories: Map<number, string> = new Map()): string {
  const title = String(topic.title ?? text("Tópico", "Topic"));
  const id = String(topic.id ?? "");
  const slug = String(topic.slug ?? "");
  const category = categoryName(topic, categories);
  const replies = Number(topic.reply_count ?? 0);
  const url = `${BASE}/t/${encodeURIComponent(slug)}/${id}`;
  return `- ${title} (#${id})${category ? ` · ${category}` : ""} · ${replies} ${text("respostas", "replies")}\n  ${url}`;
}

export function forumSiteBasicInfo(data: unknown): JsonObject {
  if (!isObject(data)) throw new CliError(text("A resposta de informações básicas do Discourse está em formato inválido.", "Discourse basic site information has an invalid shape."), 1);
  if (typeof data.title === "string" && data.title.trim()) return data;
  throw new CliError(text("A resposta de informações básicas do Discourse está incompleta.", "Discourse basic site information is incomplete."), 1);
}

async function fetchCategoryTopics(slug: string, id: number, count: number): Promise<JsonObject[]> {
  const items: JsonObject[] = [];
  const pageSize = 30;
  for (let page = 0; page < 10 && items.length < count; page++) {
    const data = await request(`/c/${encodeURIComponent(slug)}/${id}.json`, { page: String(page), per_page: String(pageSize) });
    if (!isObject(data.topic_list) || !Array.isArray(data.topic_list.topics)) {
      throw new CliError(text("O Discourse retornou uma página de tópicos inválida.", "Discourse returned an invalid topic page."), 1);
    }
    const topicList = data.topic_list;
    const batch = objectArray(topicList.topics);
    if (!batch.length) break;
    const seen = new Set(items.map((topic) => Number(topic.id)));
    for (const topic of batch) {
      const topicId = Number(topic.id);
      if (!Number.isSafeInteger(topicId) || !seen.has(topicId)) { items.push(topic); if (Number.isSafeInteger(topicId)) seen.add(topicId); }
    }
    if (batch.length < pageSize || !topicList.more_topics_url) break;
  }
  return items.slice(0, count);
}

async function fetchTopicPosts(data: JsonObject): Promise<{ posts: JsonObject[]; total: number; truncated: boolean }> {
  const deadline = AbortSignal.timeout(30_000);
  const stream = isObject(data.post_stream) ? data.post_stream : {};
  const initial = objectArray(stream.posts);
  const streamIds = Array.isArray(stream.stream) ? stream.stream : Array.isArray(stream.post_ids) ? stream.post_ids : [];
  const ids = [...new Set(streamIds.map(Number).filter((id) => Number.isSafeInteger(id) && id > 0))];
  if (!ids.length) {
    const total = Number(data.posts_count ?? (Number(data.reply_count) + 1));
    const known = Number.isSafeInteger(total) && total >= 0;
    return { posts: initial, total: known ? total : initial.length, truncated: !known || initial.length < total };
  }
  const wanted = ids.slice(0, MAX_TOPIC_POSTS);
  const byId = new Map<number, JsonObject>(initial.map((post) => [Number(post.id), post] as const));
  const missing = wanted.filter((id) => !byId.has(id));
  const batches: string[][] = [];
  for (let offset = 0; offset < missing.length; offset += 20) batches.push(missing.slice(offset, offset + 20).map(String));
  for (let offset = 0; offset < batches.length; offset += 3) {
    const pages = await Promise.all(batches.slice(offset, offset + 3).map(async (batch) => {
      const response = await request(`/t/${String(data.id)}/posts.json`, { "post_ids[]": batch }, deadline);
      const postStream = isObject(response.post_stream) ? response.post_stream : {};
      return objectArray(postStream.posts);
    }));
    for (const posts of pages) for (const post of posts) byId.set(Number(post.id), post);
  }
  const posts = wanted.map((id) => byId.get(id)).filter((post): post is JsonObject => Boolean(post));
  return { posts, total: ids.length, truncated: ids.length > MAX_TOPIC_POSTS || posts.length < wanted.length };
}

export function registerForumCommands(program: Command): void {
  const forum = program.command("forum").description(text("consultar categorias, tópicos e discussões públicas do Discourse", "browse public Discourse categories, topics and discussions"));

  forum.command("status").description(text("consultar informações públicas do Fórum", "show public Forum information"))
    .action(async function (this: Command) {
      const data = await request("/site/basic-info.json");
      const settings = forumSiteBasicInfo(data);
      const title = settings.title;
      const description = settings.description ?? "";
      const report = { available: true, title, description, version: data.version ?? null, url: BASE };
      output(this, report, `${text("Fórum", "Forum")}: ${String(title)}\n${String(description)}\n${BASE}`);
    });

  forum.command("categories").description(text("listar categorias públicas do Fórum, incluindo subcategorias", "list public Forum categories, including subcategories"))
    .action(async function (this: Command) {
      const data = await request("/site.json");
      if (!Array.isArray(data.categories) && !(isObject(data.category_list) && Array.isArray(data.category_list.categories))) {
        throw new CliError(text("O Discourse retornou uma lista de categorias inválida.", "Discourse returned an invalid category list."), 1);
      }
      const categories = categoriesFrom(data);
      const items = categories.map((category) => ({
        id: category.id, name: category.name, slug: category.slug, parentCategoryId: category.parent_category_id ?? null,
        description: category.description_text ?? category.description, topicCount: category.topic_count,
        postCount: category.post_count, readRestricted: category.read_restricted,
        url: `${BASE}/c/${encodeURIComponent(String(category.slug ?? ""))}/${category.id}`,
      }));
      output(this, { total: items.length, items }, items.map((item) => `- ${item.name} (${item.topicCount} ${text("tópicos", "topics")}) · ${item.url}`).join("\n") || text("Nenhuma categoria pública encontrada.", "No public categories found."));
    });

  forum.command("topics").description(text("listar tópicos recentes ou de uma categoria", "list recent topics or topics in a category"))
    .option("--category <slug>", text("filtrar pelo slug da categoria", "filter by category slug"))
    .option("--limit <number>", text("quantidade máxima de resultados", "maximum number of results"), "20")
    .action(async function (options: { category?: string; limit: string }, command: Command) {
      const count = parseForumLimit(options.limit);
      let topics: JsonObject[];
      if (options.category) {
        const categoriesData = await request("/site.json");
        const category = categoriesFrom(categoriesData).find((item) => item.slug === options.category);
        if (!category) throw new CliError(text(`Categoria não encontrada: ${options.category}`, `Category not found: ${options.category}`), 2);
        topics = await fetchCategoryTopics(String(category.slug), Number(category.id), count);
      } else {
        const data = await request("/latest.json", { per_page: String(count) });
        if (!isObject(data.topic_list) || !Array.isArray(data.topic_list.topics)) {
          throw new CliError(text("O Discourse retornou uma lista de tópicos inválida.", "Discourse returned an invalid topic list."), 1);
        }
        topics = objectArray(data.topic_list.topics).slice(0, count);
      }
      const categoriesData = await request("/site.json");
      const categoryMap = new Map<number, string>(categoriesFrom(categoriesData).map((item) => [Number(item.id), String(item.name ?? "")] as const));
      const items = topics.map((topic) => ({ ...topic, category: categoryName(topic, categoryMap) ?? null }));
      output(command, { total: items.length, items }, items.map((item) => topicSummary(item, categoryMap)).join("\n") || text("Nenhum tópico encontrado.", "No topics found."));
    });

  forum.command("search").description(text("pesquisar tópicos e publicações públicas", "search public topics and posts"))
    .argument("<term>", text("termo de pesquisa", "search term"))
    .option("--limit <number>", text("quantidade máxima combinada de resultados", "maximum combined result count"), "20")
    .action(async function (term: string, options: { limit: string }, command: Command) {
      const max = parseForumLimit(options.limit);
      const data = await request("/search.json", { q: term });
      if (!Array.isArray(data.posts) || !Array.isArray(data.topics)) {
        throw new CliError(text("O Discourse retornou resultados de pesquisa em formato inválido.", "Discourse returned an invalid search result format."), 1);
      }
      const rawPosts = objectArray(data.posts);
      const rawTopics = objectArray(data.topics);
      const categoriesData = await request("/site.json");
      const categoryMap = new Map<number, string>(categoriesFrom(categoriesData).map((item) => [Number(item.id), String(item.name ?? "")] as const));
      const topicById = new Map(rawTopics.map((topic) => [Number(topic.id), topic] as const));
      const posts = rawPosts.map((post) => {
        const relatedTopic = topicById.get(Number(post.topic_id));
        const topicSlug = String(post.slug ?? relatedTopic?.slug ?? "");
        return {
        postId: post.id, topicId: post.topic_id, topicTitle: post.topic_title ?? relatedTopic?.title ?? text("Tópico", "Topic"), username: post.username,
        excerpt: forumHtmlToText(String(post.blurb ?? "")),
        url: absoluteUrl(post.post_url ?? post.url, `${BASE}/t/${encodeURIComponent(topicSlug)}/${post.topic_id}${Number.isSafeInteger(Number(post.post_number)) ? `/${Number(post.post_number)}` : ""}`),
        };
      });
      const topics = rawTopics.map((topic) => ({
        id: topic.id, title: topic.title, slug: topic.slug, category: categoryName(topic, categoryMap),
        url: `${BASE}/t/${encodeURIComponent(String(topic.slug ?? ""))}/${topic.id}`,
      }));
      const selected: Array<{ kind: "post"; item: typeof posts[number] } | { kind: "topic"; item: typeof topics[number] }> = [];
      for (let index = 0; selected.length < max && (index < posts.length || index < topics.length); index++) {
        if (index < topics.length && selected.length < max) selected.push({ kind: "topic", item: topics[index]! });
        if (index < posts.length && selected.length < max) selected.push({ kind: "post", item: posts[index]! });
      }
      const selectedPosts = selected.filter((entry): entry is { kind: "post"; item: typeof posts[number] } => entry.kind === "post").map((entry) => entry.item);
      const selectedTopics = selected.filter((entry): entry is { kind: "topic"; item: typeof topics[number] } => entry.kind === "topic").map((entry) => entry.item);
      const results = { query: term, total: selected.length, totalAvailable: posts.length + topics.length, posts: selectedPosts, topics: selectedTopics };
      output(command, results, [
        ...selectedTopics.map((item) => `- [${text("Tópico", "Topic")}] ${item.title} · ${item.url}`),
        ...selectedPosts.map((item) => `- [${text("Publicação", "Post")}] ${item.topicTitle} · ${item.username}\n  ${item.excerpt}\n  ${item.url}`),
      ].join("\n") || text("Nenhum resultado encontrado.", "No results found."));
    });

  forum.command("topic").description(text("consultar um tópico e suas publicações", "show a topic and its posts"))
    .argument("<topic>", text("ID ou slug/ID do tópico", "topic ID or slug/ID"))
    .action(async function (this: Command, identifier: string) {
      const match = identifier.match(/^(?:[^/]+\/)?(\d+)$/);
      if (!match) throw new CliError(text("Informe o ID do tópico ou slug/ID.", "Provide a topic ID or slug/ID."), 2);
      const id = match?.[1];
      if (!id) throw new CliError(text("ID de tópico inválido.", "Invalid topic ID."), 2);
      const data = await request(`/t/${id}.json`);
      if (!isObject(data.post_stream) || !Array.isArray(data.post_stream.posts)) throw new CliError(text("O Discourse retornou um tópico em formato inválido.", "Discourse returned an invalid topic response."), 1);
      const fetched = await fetchTopicPosts(data);
      const categoriesData = await request("/site.json");
      const categoryMap = new Map(categoriesFrom(categoriesData).map((item) => [Number(item.id), String(item.name ?? "")]));
      const items = fetched.posts.map((post) => ({
        id: post.id, postNumber: post.post_number, username: post.username, createdAt: post.created_at,
        content: forumHtmlToText(String(post.cooked ?? "")),
      }));
      const report = {
        id: data.id, title: data.title, slug: data.slug, category: categoryName(data, categoryMap) ?? null,
        replyCount: data.reply_count, totalPosts: fetched.total, truncated: fetched.truncated,
        url: `${BASE}/t/${encodeURIComponent(String(data.slug ?? ""))}/${data.id}`, posts: items,
      };
      output(this, report, `${String(data.title ?? text("Tópico", "Topic"))}\n${report.url}\n${text("Categoria", "Category")}: ${report.category ?? "—"} · ${text("Respostas", "Replies")}: ${String(data.reply_count ?? 0)}\n\n${items.map((post) => `${post.username} · ${post.createdAt}\n${post.content}`).join("\n\n")}${fetched.truncated ? `\n\n${text("Atenção: a saída foi limitada a 200 publicações.", "Note: output was limited to 200 posts.")}` : ""}`);
    });

  forum.command("verify").description(text("verificar endpoints públicos do Discourse", "verify public Discourse endpoints"))
    .action(async function (this: Command) {
      const [site, categories, latest] = await Promise.all([
        request("/site/basic-info.json"), request("/site.json"), request("/latest.json", { per_page: "1" }),
      ]);
      const settings = forumSiteBasicInfo(site);
      const categoryItems = categoriesFrom(categories);
      const hasTitle = typeof settings.title === "string" && settings.title.trim().length > 0;
      const hasCategories = Array.isArray(categories.categories)
        || Array.isArray(isObject(categories.category_list) ? categories.category_list.categories : undefined);
      const report = {
        available: hasTitle && hasCategories
          && isObject(latest.topic_list) && Array.isArray(latest.topic_list.topics),
        site: settings.title,
        categoriesAvailable: hasCategories,
        categoriesCount: categoryItems.length,
        topicsAvailable: isObject(latest.topic_list) && Array.isArray(latest.topic_list.topics),
        url: BASE,
      };
      if (!report.available) throw new CliError(text("A verificação do Fórum falhou: uma ou mais respostas estão incompletas.", "Forum verification failed: one or more responses are incomplete."), 1);
      output(this, report, text("Site, categorias e tópicos públicos do Discourse estão acessíveis.", "Discourse site, categories and public topics are accessible."));
    });
}
