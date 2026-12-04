import { readConfig } from "./config.js";

export type CliLanguage = "pt-BR" | "en";

const messages: Record<CliLanguage, Record<string, string>> = {
  "pt-BR": {
    "cli.description": "Interface de linha de comando do projeto independente Central Macatuba",
    "cli.version": "exibir a versão da CLI",
    "option.json": "exibir saída em formato JSON",
    "option.profile": "usar um perfil de configuração nomeado",
    "option.verbose": "habilitar registros de diagnóstico",
    "option.quiet": "ocultar mensagens informativas não essenciais",
    "option.noColor": "desabilitar cores na saída",
    "id.description": "autenticação com o Central Macatuba ID",
    "id.login": "entrar usando a autorização de dispositivo OAuth",
    "id.whoami": "exibir a conta autenticada do CM ID",
    "id.logout": "remover a sessão local do CM ID e solicitar a revogação do token",
    "api.description": "usar a API pública da Central Macatuba por meio do SDK oficial",
    "api.health": "verificação de integridade da API pública",
    "api.status": "verificar a disponibilidade da API pública (atalho de integridade)",
    "api.endpoints": "listar todos os endpoints públicos disponíveis no SDK instalado",
    "services.description": "atalho em inglês para o catálogo público de serviços",
    "services.export": "exportar o catálogo público completo de serviços em JSON",
    "services.list": "listar os serviços públicos",
    "services.search": "pesquisar serviços públicos",
    "doctor.description": "verificar o ambiente local e os requisitos da CLI",
    "config.description": "consultar e gerenciar a configuração local da CLI",
    "config.path": "exibir o caminho do arquivo de configuração",
    "config.get": "consultar um valor da configuração",
    "config.set": "definir um valor de configuração que não seja segredo",
    "language.description": "consultar ou alterar o idioma da CLI",
    "language.current": "Idioma atual",
    "language.updated": "Idioma alterado para {language}.",
    "language.invalid": "Idioma inválido. Use pt-BR ou en.",
    "language.help": "Idioma disponível: pt-BR (português brasileiro) ou en (inglês).",
    "api.verify": "verificar este recurso na API",
    "api.search": "pesquisar neste recurso da API",
    "api.generate": "gerar este recurso pela API",
    "api.listAlerts": "listar alertas pela API",
    "api.param": "parâmetro de consulta da API no formato chave=valor (pode ser repetido)",
    "api.output": "salvar a resposta JSON em um novo arquivo",
    "api.notifications": "enviar o cabeçalho explícito de consentimento para notificações SOS",
    "api.term": "termo opcional de pesquisa",
    "api.calendarYear": "ano do calendário",
    "api.calendarFormat": "formato: json, pdf ou png",
    "api.calendarOutput": "salvar o calendário gerado em um novo arquivo",
    "api.invalidFormat": "--format deve ser json, pdf ou png.",
    "api.invalidParam": "Parâmetro --param inválido: {value}. Use chave=valor.",
    "api.invalidParamName": "Nome de parâmetro inválido da API: {key}",
    "examples.title": "Exemplos:",
    "examples.alias": "Atalho:",
    "examples.doctor": "diagnóstico",
    "examples.apiEndpoints": "listar endpoints da API",
    "examples.apiHealth": "verificar a API pública",
    "examples.journal": "pesquisar no Jornal",
    "examples.calendar": "gerar calendário em PDF",
    "examples.map": "pesquisar no Mapa",
    "examples.sos": "listar alertas SOS com consentimento explícito",
    "examples.id": "entrar no CM ID",
    "examples.config": "exibir o caminho da configuração",
  },
  en: {
    "cli.description": "Command-line interface for the independent Central Macatuba project",
    "cli.version": "display the CLI version",
    "option.json": "output machine-readable JSON",
    "option.profile": "use a named configuration profile",
    "option.verbose": "enable diagnostic logging",
    "option.quiet": "suppress non-essential informational messages",
    "option.noColor": "disable colored output",
    "id.description": "authenticate with Central Macatuba ID",
    "id.login": "sign in using OAuth Device Authorization",
    "id.whoami": "show the authenticated CM ID account",
    "id.logout": "remove the local CM ID session and request token revocation",
    "api.description": "use the public Central Macatuba API through the official SDK",
    "api.health": "public API health check",
    "api.status": "check public API availability (health alias)",
    "api.endpoints": "list every public endpoint exposed by the installed SDK",
    "services.description": "English alias for the public services catalogue",
    "services.export": "export the full public services catalogue as JSON",
    "services.list": "list public services",
    "services.search": "search public services",
    "doctor.description": "check the local runtime and CLI environment",
    "config.description": "inspect and manage local CLI configuration",
    "config.path": "print the configuration file path",
    "config.get": "read a configuration value",
    "config.set": "set a non-secret configuration value",
    "language.description": "show or change the CLI language",
    "language.current": "Current language",
    "language.updated": "Language changed to {language}.",
    "language.invalid": "Invalid language. Use pt-BR or en.",
    "language.help": "Available languages: pt-BR (Brazilian Portuguese) or en (English).",
    "api.verify": "verify this API resource",
    "api.search": "search this API resource",
    "api.generate": "generate this resource through the API",
    "api.listAlerts": "list alerts through the API",
    "api.param": "API query parameter in key=value format (repeatable)",
    "api.output": "save the JSON response to a new file",
    "api.notifications": "send the explicit SOS notification consent header",
    "api.term": "optional search term",
    "api.calendarYear": "calendar year",
    "api.calendarFormat": "format: json, pdf or png",
    "api.calendarOutput": "save the generated calendar to a new file",
    "api.invalidFormat": "--format must be json, pdf or png.",
    "api.invalidParam": "Invalid --param \"{value}\". Use key=value.",
    "api.invalidParamName": "Invalid API parameter name: {key}",
    "examples.title": "Examples:",
    "examples.alias": "Alias:",
    "examples.doctor": "run diagnostics",
    "examples.apiEndpoints": "list API endpoints",
    "examples.apiHealth": "check the public API",
    "examples.journal": "search the Journal",
    "examples.calendar": "generate a PDF calendar",
    "examples.map": "search the Map",
    "examples.sos": "list SOS alerts with explicit consent",
    "examples.id": "sign in to CM ID",
    "examples.config": "print the configuration path",
  },
};

let currentLanguage: CliLanguage = "pt-BR";

export function normalizeLanguage(value: unknown): CliLanguage | undefined {
  if (value === "pt-BR" || value === "pt-br" || value === "pt") return "pt-BR";
  if (value === "en" || value === "en-US" || value === "en-GB") return "en";
  return undefined;
}

export function setCurrentLanguage(language: CliLanguage): void {
  currentLanguage = language;
}

export async function loadLanguage(): Promise<CliLanguage> {
  const override = process.env.CM_LANGUAGE;
  if (override) {
    const normalized = normalizeLanguage(override);
    if (!normalized) throw new Error("CM_LANGUAGE must be pt-BR or en.");
    currentLanguage = normalized;
    return normalized;
  }
  const config = await readConfig();
  currentLanguage = normalizeLanguage(config.language) ?? "pt-BR";
  return currentLanguage;
}

export function getCurrentLanguage(): CliLanguage {
  return currentLanguage;
}

export function t(key: string, values: Record<string, string | number> = {}): string {
  let message = messages[currentLanguage][key] ?? messages.en[key] ?? key;
  for (const [name, value] of Object.entries(values)) {
    message = message.replaceAll(`{${name}}`, String(value));
  }
  return message;
}

export function apiMethodDescription(method: string): string {
  const key = method === "verificar" ? "api.verify"
    : method === "pesquisar" ? "api.search"
    : method === "gerar" ? "api.generate"
    : method === "listarAlertas" ? "api.listAlerts"
    : "api.verify";
  return t(key);
}
