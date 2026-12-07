import { Command } from "commander";
import { CliError } from "../core/errors.js";
import { writeOutput } from "../core/output.js";

const BASE = "https://centralmacatuba.discourse.group";

type JsonObject = Record<string, unknown>;

async function request(path: string, params: Record<string, string> = {}): Promise<JsonObject> {
  const url = new URL(path, BASE);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(12_000),
      cache: "no-store",
    });
  } catch (error) {
    throw new CliError("Não foi possível acessar a API pública do Fórum Central Macatuba.", 1, { cause: error });
  }
  if (!response.ok) throw new CliError(\`O Discourse respondeu HTTP \${response.status} em \${path}.\`, 1);
  const data = await response.json() as JsonObject;
  if (typeof data.error === "string") throw new CliError(\`Erro Discourse: \${data.error}\`, 1);
  return data;
}

function htmlToText(value: string): string {
  return value.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<(br|\/p|\/div|\/li|\/h[1-6])\b[^>]*>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/\n{3,}/g, "\n\n").trim();
}

function output(command: Command, value: unknown, human: string): void {
  writeOutput(command.optsWithGlobals().json ? value : human, { json: Boolean(command.optsWithGlobals().json) });
}

function limit(value: string): number {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed < 1) throw new CliError("O limite deve ser um número positivo.", 2);
  return Math.min(parsed, 50);
}

function topicSummary(topic: JsonObject): string {
  const title = String(topic.title ?? "Tópico");
  const id = String(topic.id ?? "");
  const slug = String(topic.slug ?? "");
  const category = String(topic.category_name ?? "Sem categoria");
  const replies = Number(topic.reply_count ?? 0);
  const url = \`\${BASE}/t/\${encodeURIComponent(slug)}/\${id}\`;
  return \`- \${title} (#\${id}) · \${category} · \${replies} respostas\\n  \${url}\`;
}

export function registerForumCommands(program: Command): void {
  const forum = program.command("forum").description("consultar categorias, tópicos e discussões públicas do Discourse");

  forum.command("status").description("consultar informações públicas do Fórum")
    .action(async function (this: Command) {
      const data = await request("/site.json");
      const info = data.site as JsonObject;
      const report = { available: true, title: info.title, description: info.description, version: data.version ?? null, url: BASE };
      output(this, report, \`Fórum: \${String(info.title ?? "Central Macatuba")}\\n\${String(info.description ?? "")}\\n\${BASE}\`);
    });

  forum.command("categories").description("listar categorias públicas do Fórum")
    .option("--include-subcategories", "incluir subcategorias")
    .action(async function (options: { includeSubcategories?: boolean }, command: Command) {
      const data = await request("/categories.json", options.includeSubcategories ? { include_subcategories: "true" } : {});
      const categories = ((data.category_list as JsonObject)?.categories ?? []) as JsonObject[];
      const items = categories.map((category) => ({
        id: category.id, name: category.name, slug: category.slug, description: category.description_text ?? category.description,
        topicCount: category.topic_count, postCount: category.post_count, readRestricted: category.read_restricted,
        url: \`\${BASE}/c/\${encodeURIComponent(String(category.slug ?? ""))}/\${category.id}\`,
      }));
      output(command, { total: items.length, items }, items.map((item) => \`- \${item.name} (\${item.topicCount} tópicos) · \${item.url}\`).join("\\n") || "Nenhuma categoria pública encontrada.");
    });

  forum.command("topics").description("listar tópicos recentes ou de uma categoria")
    .option("--category <slug>", "filtrar por slug da categoria")
    .option("--limit <number>", "quantidade máxima de resultados", "20")
    .action(async function (options: { category?: string; limit: string }, command: Command) {
      const count = String(limit(options.limit));
      let data: JsonObject;
      if (options.category) {
        const categoriesData = await request("/categories.json");
        const categories = ((categoriesData.category_list as JsonObject)?.categories ?? []) as JsonObject[];
        const category = categories.find((item) => item.slug === options.category);
        if (!category) throw new CliError(\`Categoria não encontrada: \${options.category}\`, 2);
        data = await request(\`/c/\${encodeURIComponent(String(category.slug))}/\${category.id}.json\`, { page: "0" });
      } else {
        data = await request("/latest.json", { per_page: count });
      }
      const topics = ((data.topic_list as JsonObject)?.topics ?? []) as JsonObject[];
      const items = topics.slice(0, Number(count));
      output(command, { total: topics.length, items }, items.map(topicSummary).join("\\n") || "Nenhum tópico encontrado.");
    });

  forum.command("search").description("pesquisar tópicos e publicações públicas")
    .argument("<term>", "termo de pesquisa")
    .option("--limit <number>", "quantidade máxima de resultados", "20")
    .action(async function (term: string, options: { limit: string }, command: Command) {
      const data = await request("/search.json", { q: term });
      const posts = ((data.posts ?? []) as JsonObject[]).map((post) => ({
        postId: post.id, topicId: post.topic_id, topicTitle: post.topic_title, username: post.username,
        excerpt: htmlToText(String(post.blurb ?? "")), url: post.url,
      }));
      const topics = ((data.topics ?? []) as JsonObject[]).map((topic) => ({
        id: topic.id, title: topic.title, slug: topic.slug, category: topic.category_name,
        url: \`\${BASE}/t/\${encodeURIComponent(String(topic.slug ?? ""))}/\${topic.id}\`,
      }));
      const max = limit(options.limit);
      output(command, { query: term, posts: posts.slice(0, max), topics: topics.slice(0, max) },
        [...topics.slice(0, max).map((item) => \`- [Tópico] \${item.title} · \${item.url}\`),
          ...posts.slice(0, max).map((item) => \`- [Publicação] \${item.topicTitle} · \${item.username}\\n  \${item.excerpt}\\n  \${item.url}\`)].join("\\n") || "Nenhum resultado encontrado.");
    });

  forum.command("topic").description("consultar um tópico e suas publicações")
    .argument("<topic>", "ID ou slug/ID do tópico")
    .action(async function (identifier: string, _options: unknown, command: Command) {
      const match = identifier.match(/^(?:[^/]+\/)?(\d+)$/);
      if (!match) throw new CliError("Informe o ID do tópico ou slug/ID.", 2);
      const id = match[1]!;
      const data = await request(\`/t/\${id}.json\`);
      const posts = ((data.post_stream as JsonObject)?.posts ?? []) as JsonObject[];
      const first = posts[0] ?? {};
      const items = posts.map((post) => ({
        id: post.id, postNumber: post.post_number, username: post.username, createdAt: post.created_at,
        content: htmlToText(String(post.cooked ?? "")),
      }));
      const report = {
        id: data.id, title: data.title, slug: data.slug, category: data.category_name,
        replyCount: data.reply_count, url: \`\${BASE}/t/\${encodeURIComponent(String(data.slug ?? ""))}/\${data.id}\`,
        posts: items,
      };
      output(command, report, \`\${String(data.title ?? "Tópico")}\\n\${report.url}\\nCategoria: \${String(data.category_name ?? "—")} · Respostas: \${String(data.reply_count ?? 0)}\\n\\n\${items.map((post) => \`\${post.username} · \${post.createdAt}\\n\${post.content}\`).join("\\n\\n") || htmlToText(String(first.cooked ?? ""))}\`);
    });

  forum.command("verify").description("verificar endpoints públicos do Discourse")
    .action(async function (this: Command) {
      const [site, categories, latest] = await Promise.all([
        request("/site.json"), request("/categories.json"), request("/latest.json", { per_page: "1" }),
      ]);
      const report = {
        available: true,
        site: (site.site as JsonObject)?.title ?? null,
        categoriesAvailable: Array.isArray((categories.category_list as JsonObject)?.categories),
        topicsAvailable: Array.isArray((latest.topic_list as JsonObject)?.topics),
        url: BASE,
      };
      output(this, report, "Site, categorias e tópicos públicos do Discourse estão acessíveis.");
    });
}
