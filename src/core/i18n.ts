import { readConfig } from "./config.js";

export type CliLanguage = "pt-BR" | "en";

const messages: Record<CliLanguage, Record<string, string>> = {
  "pt-BR": {
    "cli.description": "Interface de linha de comando do projeto independente Central Macatuba",
    "help.usage": "Uso",
    "help.options": "Opções",
    "help.commands": "Comandos",
    "help.arguments": "Argumentos",
    "help.option": "exibir ajuda do comando",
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
    "id.logoutLocalOnly": "remover somente o cofre local, sem solicitar revogação remota",
    "id.status": "exibir o estado da sessão CM ID local",
    "id.verify": "validar discovery OIDC e configuração local do cliente CM ID",
    "api.description": "usar a API pública da Central Macatuba por meio do SDK oficial",
    "api.health": "verificação de integridade da API pública",
    "api.services": "catálogo público de serviços",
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
    "config.list": "listar as configurações do perfil ativo sem revelar dados sensíveis",
    "config.validate": "validar a estrutura e os perfis do arquivo de configuração",
    "config.allProfiles": "listar também os demais perfis",
    "config.key": "chave de configuração",
    "config.value": "valor não sensível da configuração",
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
    "api.calendarReturn": "retorno para pdf/png: blob (arquivo, padrão) ou url (JSON com a URL pública no R2)",
    "api.calendarOutput": "salvar o calendário gerado em um novo arquivo",
    "api.invalidFormat": "--format deve ser json, pdf ou png.",
    "api.invalidReturn": "--return deve ser blob ou url.",
    "api.returnUrlRequiresBinary": "--return url só vale para --format pdf ou png; com --format json a API responde 400.",
    "api.invalidParam": "Parâmetro --param inválido: {value}. Use chave=valor.",
    "api.invalidParamName": "Nome de parâmetro inválido da API: {key}",
    "examples.title": "Exemplos:",
    "examples.alias": "Atalho:",
    "examples.doctor": "executar diagnóstico",
    "examples.apiEndpoints": "listar endpoints da API",
    "examples.apiHealth": "verificar a API pública",
    "examples.journal": "pesquisar no Jornal",
    "examples.calendar": "gerar calendário em PDF",
    "examples.map": "pesquisar no Mapa",
    "examples.sos": "listar alertas SOS com consentimento explícito",
    "examples.id": "entrar no CM ID",
    "examples.config": "exibir o caminho da configuração",
    "version.description": "mostrar a versão instalada da CLI",
    "doctor.fix": "aplicar reparos locais seguros (criar configuração ausente)",
    "completion.description": "gerar autocompletar contextual para o shell",
    "update.description": "verificar ou instalar atualizações da CLI",
    "update.check": "consultar a versão publicada no npm",
    "update.install": "instalar a versão mais recente publicada",
    "update.manager": "npm ou pnpm",
    "selfUpdate.description": "atalho para instalar a versão mais recente da CLI",
  },
  en: {
    "cli.description": "Command-line interface for the independent Central Macatuba project",
    "help.usage": "Usage",
    "help.options": "Options",
    "help.commands": "Commands",
    "help.arguments": "Arguments",
    "help.option": "display help for command",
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
    "id.logoutLocalOnly": "remove only the local vault without requesting remote token revocation",
    "id.status": "show the local CM ID session state",
    "id.verify": "validate OIDC discovery and local CM ID client settings",
    "api.description": "use the public Central Macatuba API through the official SDK",
    "api.health": "public API health check",
    "api.services": "public services catalogue",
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
    "config.list": "list the active profile configuration without exposing sensitive data",
    "config.validate": "validate the configuration file structure and profiles",
    "config.allProfiles": "also list other profiles",
    "config.key": "configuration key",
    "config.value": "non-sensitive configuration value",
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
    "api.calendarReturn": "return for pdf/png: blob (file, default) or url (JSON with the public R2 URL)",
    "api.calendarOutput": "save the generated calendar to a new file",
    "api.invalidFormat": "--format must be json, pdf or png.",
    "api.invalidReturn": "--return must be blob or url.",
    "api.returnUrlRequiresBinary": "--return url only applies to --format pdf or png; with --format json the API answers 400.",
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
    "version.description": "show the installed CLI version",
    "doctor.fix": "apply safe local repairs (create a missing configuration)",
    "completion.description": "generate contextual shell completion",
    "update.description": "check for or install CLI updates",
    "update.check": "check the version published on npm",
    "update.install": "install the latest published version",
    "update.manager": "npm or pnpm",
    "selfUpdate.description": "shortcut to install the latest CLI version",
  },
};

let currentLanguage: CliLanguage = "pt-BR";

const ptPatterns: Array<[RegExp, string | ((...args: string[]) => string)]> = [
  [/^Error: /, "Erro: "],
  [/^The public API SDK is not installed/, "O SDK público da API não está instalado. Reinstale a CLI para restaurar a dependência @centralmacatuba/api."],
  [/^The installed public API SDK does not export a valid CentralMacatubaSDK constructor\.$/, "O SDK público da API instalado não exporta um construtor CentralMacatubaSDK válido."],
  [/^Custom CM ID issuers are disabled\. Set id\.allowCustomIssuer=true in the active profile only if you explicitly trust that issuer\.$/, "Emissores personalizados do CM ID estão desabilitados. Defina id.allowCustomIssuer=true no perfil ativo somente se confiar explicitamente nesse emissor."],
  [/^The CM ID issuer must be an HTTPS origin without credentials, path, query or fragment\.$/, "O emissor do CM ID deve ser uma origem HTTPS sem credenciais, caminho, query ou fragmento."],
  [/^CM ID logout is pending\..*$/, "O logout do CM ID está pendente. Execute id logout novamente para concluir a limpeza local e tentar a revogação remota."],
  [/^Local CM ID session removed\. Remote token revocation was not requested\.$/, "A sessão local do CM ID foi removida. A revogação remota do token não foi solicitada."],
  [/^API operation is not present in the generated OpenAPI catalog: (.+)$/, "A operação da API não existe no catálogo OpenAPI gerado: $1."],
  [/^The public API SDK is not installed\. Install .* in the current project or globally with the same package manager prefix as the CLI\.$/, "O SDK público da API não está instalado. Reinstale a CLI para restaurar a dependência @centralmacatuba/api."],
  [/^The installed public API SDK does not export a valid CentralMacatubaSDK constructor\.$/, "O SDK público da API instalado não exporta um construtor CentralMacatubaSDK válido."],
  [/^The installed .* SDK lacks requestWithMetadata pagination support\. Update the SDK to the version matching the CLI contract\.$/, "O SDK @centralmacatuba/api instalado não oferece suporte à paginação requestWithMetadata. Atualize-o para a versão compatível com o contrato da CLI."],
  [/^The CM ID issuer does not publish a revocation endpoint\. The local session was preserved; use id logout --local-only only if you accept that remote tokens may remain active\.$/, "O emissor CM ID não publica um endpoint de revogação. A sessão local foi preservada; use id logout --local-only somente se aceitar que os tokens remotos podem continuar ativos."],
  [/^CM ID token revocation failed with HTTP (\d+)\. The encrypted session remains pending; retry id logout or use --local-only\.$/, "A revogação do token CM ID falhou com HTTP $1. A sessão criptografada permanece pendente; tente id logout novamente ou use --local-only."],
  [/^The CM ID vault has no token available for revocation\. The local session remains pending\.$/, "O cofre CM ID não possui um token disponível para revogação. A sessão local permanece pendente."],
  [/^CM ID login failed after tokens were issued, and remote revocation could not be confirmed\. The provider may keep the session active until it expires\.$/, "O login CM ID falhou após a emissão dos tokens e não foi possível confirmar a revogação remota. O provedor pode manter a sessão ativa até o vencimento."],
  [/^This CM ID login attempt was canceled or superseded by another login\/logout operation\.$/, "Esta tentativa de login CM ID foi cancelada ou substituída por outra operação de login/logout."],
  [/^Another CM ID login completed while this authorization was pending\. The new session was preserved\.$/, "Outro login CM ID foi concluído enquanto esta autorização estava pendente. A nova sessão foi preservada."],
  [/^The CM ID login generation file is invalid\.$/, "O arquivo de geração de login CM ID é inválido."],
  [/^Timed out waiting for the (.+) lock\.$/, "Tempo limite aguardando o bloqueio de $1."],
  [/^Potential secret value in profile "(.+)" at key "(.+)"\.$/, "Possível segredo no perfil \"$1\" na chave \"$2\"."],
  [/^An unexpected error occurred\.$/, "Ocorreu um erro inesperado."],
  [/^The configuration file has an invalid structure\.$/, "O arquivo de configuração possui uma estrutura inválida."],
  [/^Refusing to write an invalid configuration\.$/, "A CLI se recusou a gravar uma configuração inválida."],
  [/^Configuration key cannot be empty\.$/, "A chave de configuração não pode ficar vazia."],
  [/^Secrets cannot be stored in the CLI configuration\. Use a secure credential store\.$/, "Segredos não podem ser armazenados na configuração da CLI. Use um cofre seguro de credenciais."],
  [/^Profile names may contain only letters, numbers, underscores and hyphens\.$/, "Os nomes dos perfis podem conter apenas letras, números, sublinhados e hífens."],
  [/^Language must be pt-BR or en\.$/, "O idioma deve ser pt-BR ou en."],
  [/^Configuration profile does not exist: (.+)\. Create it with "(.+)"\.$/, "O perfil de configuração não existe: $1. Crie-o com \"$2\"."],
  [/^Configuration key not set: (.+)$/, "Chave de configuração não definida: $1"],
  [/^Updated (.+) in profile (.+)\.$/, "A configuração $1 foi atualizada no perfil $2."],
  [/^Unknown API namespace: (.+)$/, "Namespace da API desconhecido: $1"],
  [/^Unknown API method: (.+)$/, "Método da API desconhecido: $1"],
  [/^CM ID discovery failed with HTTP (\d+)\.$/, "A descoberta do CM ID falhou com HTTP $1."],
  [/^The CM ID is not available yet or is temporarily unavailable\. Try again later\.$/, "O CM ID ainda não está disponível ou está temporariamente indisponível. Tente novamente mais tarde."],
  [/^CM ID client ID is not configured\. Set id.clientId before signing in\.$/, "O client ID do CM ID não está configurado. Defina id.clientId antes de entrar."],
  [/^No local CM ID session was found\. Run id login to sign in\.$/, "Nenhuma sessão CM ID local foi encontrada. Execute id login para entrar."],
  [/^CM ID session:$/, "Sessão CM ID:"],
  [/^Account: (.+)$/, "Conta: $1"],
  [/^Access token expires at: (.+)$/, "Access token expira em: $1"],
  [/^Access token expired; a refresh may be needed\.$/, "Access token expirado; uma renovação pode ser necessária."],
  [/^Access token is still valid\.$/, "Access token dentro da validade."],
  [/^Refresh token available\.$/, "Refresh token disponível."],
  [/^Refresh token unavailable\.$/, "Refresh token indisponível."],
  [/^OIDC discovery and local CM ID settings are valid\.$/, "Discovery OIDC e configuração local do CM ID válidos."],
  [/^Token: (available|unavailable) · JWKS: (available|unavailable) · UserInfo: (available|unavailable)$/, (_m, a, b, c) => `Token: ${a === "available" ? "disponível" : "indisponível"} · JWKS: ${b === "available" ? "disponível" : "indisponível"} · UserInfo: ${c === "available" ? "disponível" : "indisponível"}`],
  [/^OAuth Device Authorization: advertised\.$/, "OAuth Device Authorization: anunciado."],
  [/^OAuth Device Authorization: not advertised\.$/, "OAuth Device Authorization: não anunciado."],
  [/^OIDC discovery, token, JWKS and UserInfo endpoints are available\.$/, "Discovery OIDC, token, JWKS e UserInfo: disponíveis."],
  [/^Client ID registration and enablement cannot be verified through public discovery\.$/, "O cadastro e a habilitação do Client ID não são verificáveis pelo discovery público."],
  [/^CM ID UserInfo failed with HTTP (\d+)\. Run login again if the session was revoked\.$/, "A consulta UserInfo do CM ID falhou com HTTP $1. Faça login novamente se a sessão tiver sido revogada."],
  [/^CM ID returned an invalid ID Token; the session was not saved\.$/, "O CM ID retornou um ID Token inválido; a sessão não foi salva."],
  [/^CM ID returned an invalid JSON response\.$/, "O CM ID retornou uma resposta JSON inválida."],
  [/^CM ID returned incomplete (.+)\.$/, "O CM ID retornou dados incompletos: $1."],
  [/^CM ID token polling failed \((.+)\)\.$/, "A consulta do token do CM ID falhou ($1)."],
  [/^CM ID returned an endpoint outside the trusted HTTPS issuer origin\.$/, "O CM ID retornou um endpoint fora da origem HTTPS confiável do emissor."],
  [/^CM ID returned a device verification URL outside the trusted issuer origin\.$/, "O CM ID retornou uma URL de verificação do dispositivo fora da origem confiável do emissor."],
  [/^The CM ID device code expired\. Run login again\.$/, "O código de dispositivo do CM ID expirou. Execute o login novamente."],
  [/^The CM ID device code expired before approval\. Run login again\.$/, "O código de dispositivo do CM ID expirou antes da aprovação. Execute o login novamente."],
  [/^The CM ID session expired\. Run centralmacatuba id login again\.$/, "A sessão do CM ID expirou. Execute centralmacatuba id login novamente."],
  [/^The CM ID refresh token was rejected\. Run centralmacatuba id login again\.$/, "O token de atualização do CM ID foi rejeitado. Execute centralmacatuba id login novamente."],
  [/^No local CM ID session was found\. Run centralmacatuba id login\.$/, "Nenhuma sessão local do CM ID foi encontrada. Execute centralmacatuba id login."],
  [/^The CM ID sign-in request was denied\.$/, "A solicitação de entrada no CM ID foi negada."],
  [/^The configured CM ID issuer URL is invalid\.$/, "A URL do emissor do CM ID configurada é inválida."],
  [/^The CM ID issuer must be an HTTPS origin without a path, query or fragment\.$/, "O emissor do CM ID deve ser uma origem HTTPS sem caminho, consulta ou fragmento."],
  [/^CM ID discovery metadata is incomplete or has an unexpected issuer\.$/, "Os metadados de descoberta do CM ID estão incompletos ou apresentam um emissor inesperado."],
  [/^The configured CM ID issuer does not advertise OAuth Device Authorization\.$/, "O emissor do CM ID configurado não anuncia autorização de dispositivo OAuth."],
  [/^CM ID rejected the device authorization request\. Check that this native client is enabled for the device grant\.$/, "O CM ID rejeitou a solicitação de autorização do dispositivo. Verifique se o cliente nativo está habilitado para esse fluxo."],
  [/^The CM ID session was closed and refresh token revocation requested\.$/, "A sessão do CM ID foi encerrada e a revogação do token de atualização foi solicitada."],
  [/^Local CM ID session removed\. Remote token revocation could not be confirmed\.$/, "A sessão local do CM ID foi removida. Não foi possível confirmar a revogação remota do token."],
  [/^Authorize Central Macatuba CLI in your browser:$/, "Autorize a CLI da Central Macatuba no navegador:"],
  [/^Enter code: (.+)$/, "Digite o código: $1"],
  [/^Waiting for approval\.\.\.$/, "Aguardando aprovação..."],
  [/^Authenticated as (.+)\.$/, "Autenticado como $1."],
  [/^Credentials are encrypted in the local CM ID vault\.$/, "As credenciais estão criptografadas no cofre local do CM ID."],
  [/^CM ID session closed and refresh token revocation requested\.$/, "Sessão do CM ID encerrada e solicitação de revogação do token de atualização enviada."],
  [/^Local CM ID session removed\. Remote token revocation could not be confirmed\.$/, "Sessão local do CM ID removida. Não foi possível confirmar a revogação remota do token."],
  [/^CM_ID_PASSPHRASE must contain at least 12 characters\.$/, "CM_ID_PASSPHRASE deve conter pelo menos 12 caracteres."],
  [/^A terminal passphrase prompt is required\. Set CM_ID_PASSPHRASE for non-interactive use\.$/, "É necessário solicitar a senha no terminal. Defina CM_ID_PASSPHRASE para uso não interativo."],
  [/^Create a passphrase for the encrypted CM ID vault \(12\+ characters\)$/, "Crie uma senha para o cofre criptografado do CM ID (12 ou mais caracteres)"],
  [/^CM ID vault passphrase$/, "Senha do cofre do CM ID"],
  [/^The vault passphrase must contain at least 12 characters\.$/, "A senha do cofre deve conter pelo menos 12 caracteres."],
  [/^Confirm the vault passphrase$/, "Confirme a senha do cofre"],
  [/^Passphrases do not match\.$/, "As senhas não coincidem."],
  [/^CM ID client ID is not configured\. Register the CLI as a native OAuth client through the Central Macatuba API Admin, then run: (.+)$/, "O client ID do CM ID não está configurado. Cadastre a CLI como cliente OAuth nativo pela API Admin da Central Macatuba e execute: $1"],
  [/^CM ID returned invalid discovery metadata\.$/, "O CM ID retornou metadados de descoberta inválidos."],
  [/^CM ID discovery metadata is incomplete or has an unexpected issuer\.$/, "Os metadados de descoberta do CM ID estão incompletos ou apresentam um emissor inesperado."],
  [/^CM ID discovery returned an endpoint outside the trusted HTTPS issuer origin\.$/, "A descoberta do CM ID retornou um endpoint fora da origem HTTPS confiável do emissor."],
  [/^CM ID returned an invalid JSON response\.$/, "O CM ID retornou uma resposta JSON inválida."],
  [/^CM ID returned an incomplete device authorization response\.$/, "O CM ID retornou uma resposta incompleta de autorização do dispositivo."],
  [/^CM ID returned an incomplete token response\.$/, "O CM ID retornou uma resposta incompleta de token."],
  [/^The ID Token authorized party does not match the CLI client\.$/, "A parte autorizada do ID Token não corresponde ao cliente da CLI."],
  [/^ID Token is missing required time claims\.$/, "O ID Token não contém as declarações de tempo obrigatórias."],
  [/^ID Token has no subject\.$/, "O ID Token não contém o identificador do usuário."],
  [/^This CLI currently supports Bearer tokens for interactive CM ID sessions\.$/, "Esta CLI oferece suporte a tokens Bearer nas sessões interativas do CM ID."],
  [/^CM ID identity could not be verified\. Run login again\.$/, "Não foi possível verificar a identidade do CM ID. Faça login novamente."],
  [/^CM ID UserInfo subject does not match the verified ID Token\.$/, "O identificador retornado pelo UserInfo do CM ID não corresponde ao ID Token verificado."],
  [/^Unsupported credential vault format\.$/, "Formato do cofre de credenciais não suportado."],
  [/^Invalid token payload\.$/, "Conteúdo do token inválido."],
  [/^Unable to decrypt the CM ID credential vault\. Check your passphrase\.$/, "Não foi possível descriptografar o cofre de credenciais do CM ID. Verifique sua senha."],
  [/^Invalid credential vault\.$/, "Cofre de credenciais inválido."],
  [/^CM_LANGUAGE must be pt-BR or en\.$/, "CM_LANGUAGE deve ser pt-BR ou en."],
  [/^CM ID returned an endpoint outside the trusted HTTPS issuer origin\.$/, "O CM ID retornou um endpoint fora da origem HTTPS confiável do emissor."],
  [/^The CM ID issuer must be an HTTPS origin without a path, query or fragment\.$/, "O emissor do CM ID deve ser uma origem HTTPS sem caminho, consulta ou fragmento."],
  [/^CM ID returned an invalid ID Token; the session was not saved\.$/, "O CM ID retornou um ID Token inválido; a sessão não foi salva."],

];

export function translateText(message: string): string {
  const sanitize = (value: string) => value.replace(/[\x00-\x1F\x7F-\x9F]/g, (character) =>
    character === "\n" || character === "\t" ? character : "\\u" + character.charCodeAt(0).toString(16).padStart(4, "0"),
  );
  if (currentLanguage !== "pt-BR") return sanitize(message);
  for (const [pattern, replacement] of ptPatterns) {
    if (pattern.test(message)) return sanitize(message.replace(pattern, replacement as string));
  }
  return sanitize(message);
}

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
  try {
    const config = await readConfig();
    currentLanguage = normalizeLanguage(config.language) ?? "pt-BR";
  } catch {
    // Keep recovery commands such as --help, doctor and config path available.
    currentLanguage = "pt-BR";
  }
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
