import { Command } from "commander";
import { writeOutput } from "../core/output.js";
import { getCurrentLanguage } from "../core/i18n.js";

type Integration = {
  id: string;
  name: string;
  access: "public" | "oidc" | "local";
  capabilities: string[];
  requirement: string;
};

const INTEGRATIONS: Integration[] = [
  { id: "api", name: "API pública / SDK", access: "public", capabilities: ["health", "jornal", "mapa", "servicos", "calendario", "sos"], requirement: "@centralmacatuba/api instalado até a publicação da dependência integrada" },
  { id: "cm-id", name: "CM ID", access: "oidc", capabilities: ["login", "whoami", "logout", "status", "verify"], requirement: "issuer OIDC disponível e Client ID nativo previamente cadastrado" },
  { id: "upptime-core", name: "Upptime — serviços gerais", access: "public", capabilities: ["status"], requirement: "repositório centralmacatuba/status público" },
  { id: "upptime-host", name: "Upptime — HOST", access: "public", capabilities: ["host status", "host doctor"], requirement: "repositório centralmacatuba/status-host público" },
  { id: "websocket-monitor", name: "WebSocket Monitor", access: "public", capabilities: ["monitor status", "services", "incidents", "history", "verify"], requirement: "documentos JSON públicos publicados no GitHub Pages" },
  { id: "mcraft-network", name: "Mcraft Network", access: "public", capabilities: ["network status", "list", "search", "get", "verify"], requirement: "API pública do diretório de proxies" },
  { id: "mcraft-catalogs", name: "Mcraft Maps e Mods", access: "public", capabilities: ["maps", "mods"], requirement: "catálogos públicos disponíveis" },
  { id: "mcraft-realtime", name: "Mcraft Signal e P2P", access: "public", capabilities: ["signal status", "signal verify", "p2p status", "p2p verify"], requirement: "endpoints públicos de sinalização e relay acessíveis" },
  { id: "host", name: "Central Macatuba - HOST", access: "public", capabilities: ["host status", "host doctor", "host api health"], requirement: "status page e endpoint público de health" },
  { id: "wiki", name: "Wiki", access: "public", capabilities: ["status", "search", "page", "pages", "categories", "verify"], requirement: "Action API pública do MediaWiki" },
  { id: "forum", name: "Fórum", access: "public", capabilities: ["status", "categories", "topics", "search", "topic", "verify"], requirement: "endpoints JSON públicos do Discourse" },
];

export function getIntegrations(): Integration[] {
  return INTEGRATIONS.map((item) => ({ ...item, capabilities: [...item.capabilities] }));
}

export function registerIntegrationsCommand(program: Command): void {
  const integrations = program.command("integrations")
    .description(getCurrentLanguage() === "pt-BR" ? "listar integrações e seus requisitos" : "list integrations and their requirements");
  const english = getCurrentLanguage() === "en";
  const labels: Record<string, { name: string; requirement: string }> = english ? {
    api: { name: "Public API / SDK", requirement: "@centralmacatuba/api installed until the dependency is bundled for publication" },
    "cm-id": { name: "CM ID", requirement: "OIDC issuer available and native Client ID pre-registered" },
    "upptime-core": { name: "Upptime — core services", requirement: "public centralmacatuba/status repository" },
    "upptime-host": { name: "Upptime — HOST", requirement: "public centralmacatuba/status-host repository" },
    "websocket-monitor": { name: "WebSocket Monitor", requirement: "public JSON documents published on GitHub Pages" },
    "mcraft-network": { name: "Mcraft Network", requirement: "public proxy directory API" },
    "mcraft-catalogs": { name: "Mcraft Maps and Mods", requirement: "public catalogs available" },
    "mcraft-realtime": { name: "Mcraft Signal and P2P", requirement: "public signaling and relay endpoints reachable" },
    host: { name: "Central Macatuba - HOST", requirement: "status page and public health endpoint" },
    wiki: { name: "Wiki", requirement: "public MediaWiki Action API" },
    forum: { name: "Forum", requirement: "public Discourse JSON endpoints" },
  } : {};
  const render = (json: boolean, filter?: string) => {
    const normalized = filter?.trim().toLowerCase();
    const items = getIntegrations().filter((item) => !normalized
      || [item.id, item.name, item.access, item.requirement, ...item.capabilities].join(" ").toLowerCase().includes(normalized));
    const report = { count: items.length, integrations: items };
    const human = items.map((item) => {
      const localized = labels[item.id];
      return `- ${localized?.name ?? item.name} [${item.access}]\n  ${english ? "Commands" : "Comandos"}: ${item.capabilities.join(", ")}\n  ${english ? "Requirement" : "Requisito"}: ${localized?.requirement ?? item.requirement}`;
    }).join("\n") || (english ? "No integrations found." : "Nenhuma integração encontrada.");
    writeOutput(json ? report : human, { json });
  };
  integrations.option("--filter <term>", english ? "filter by name, type or command" : "filtrar por nome, tipo ou comando")
    .action((options: { filter?: string }) => { render(Boolean(integrations.optsWithGlobals().json), options.filter); });
  integrations.command("list").description(english ? "list registered integrations" : "listar integrações registradas")
    .option("--filter <term>", english ? "filter by name, type or command" : "filtrar por nome, tipo ou comando")
    .action((options: { filter?: string }) => { render(Boolean(integrations.optsWithGlobals().json), options.filter); });
}
