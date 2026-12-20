# Central Macatuba - CLI

Interface oficial de linha de comando para desenvolvedores e operadores interagirem com o ecossistema Central Macatuba.

A Central Macatuba é um projeto independente, sem vínculo com a Prefeitura Municipal de Macatuba.

## Pacote e executáveis

- **Pacote npm:** `@centralmacatuba/cli`
- **Executável principal:** `centralmacatuba`
- **Alias curto:** `cm`
- **Runtime:** Node.js 22.22.2 ou superior
- **Gerenciador de pacotes do projeto:** pnpm 12.12.1

Os dois executáveis apontam para a mesma implementação e aceitam os mesmos comandos e opções.

## Idioma

A CLI oferece português brasileiro (`pt-BR`) e inglês (`en`). O idioma padrão é `pt-BR`, inclusive em instalações novas ou configurações antigas que ainda não tenham uma preferência salva.

```sh
# Ver o idioma atual
centralmacatuba language

# Alterar para inglês
centralmacatuba language set en

# Voltar para português brasileiro
centralmacatuba language set pt-BR
```

A preferência é armazenada globalmente no arquivo de configuração, não varia entre perfis. A variável de ambiente `CM_LANGUAGE` pode sobrescrever o idioma para uma execução (`pt-BR` ou `en`). Os nomes dos comandos e das opções permanecem estáveis para não quebrar scripts; descrições, ajuda e mensagens da interface são localizadas.

## Instalação

A primeira versão estável (`0.1.0`) ainda não foi publicada no npm. Após a publicação:

```sh
npm install --global @centralmacatuba/cli
centralmacatuba --help
cm --help
```

### SDK da API

O catálogo de comandos de `centralmacatuba api` é gerado a partir do `openapi/openapi.json` incluído no SDK `@centralmacatuba/api`. Os namespaces, métodos, rotas, parâmetros e operationIds não são duplicados em uma lista manual na CLI. O SDK (`@centralmacatuba/api@0.1.1`, versão exata) é uma dependência normal da CLI (não `peerDependency`), então basta instalar a CLI — nenhuma instalação separada do SDK é necessária.

Os comandos e `api endpoints` usam o catálogo gerado do OpenAPI incluído no SDK; a CLI valida se a versão instalada do SDK implementa todas as operações do contrato. Cada método aceita parâmetros de consulta repetíveis com `--param chave=valor` e pode salvar respostas JSON com `--output <arquivo>`. O atalho `api status` verifica a disponibilidade pública e `api services export --output servicos.json` exporta o catálogo completo. O calendário também oferece `--year`, `--format json|pdf|png`, `--return blob|url` e `--output`; com `--return blob` (padrão para pdf/png) o arquivo é salvo localmente, e com `--return url` a resposta é o JSON `{ano, formato, url}` com a URL pública do arquivo no R2 (`--return url` com `--format json` é rejeitado, pois a API responde 400). Para o SOS, `--notifications-granted` envia o cabeçalho de consentimento somente quando informado explicitamente. Consulte `centralmacatuba api endpoints` para ver a lista completa. Se a dependência do SDK estiver ausente (instalação quebrada), os comandos `api` orientam a reinstalar a CLI. A CLI não reimplementa os endpoints nem envia tokens CM ID à API pública.

## Comandos disponíveis

```sh
# Idioma
centralmacatuba language
centralmacatuba language set pt-BR
centralmacatuba language set en

# Ajuda, versão e diagnóstico local
centralmacatuba --help
centralmacatuba --version
centralmacatuba doctor
centralmacatuba doctor --fix
centralmacatuba integrations
centralmacatuba self-update
centralmacatuba version

# Configuração local
centralmacatuba config path
centralmacatuba config list
centralmacatuba config validate
centralmacatuba config get api.baseUrl
centralmacatuba config set api.baseUrl https://publica.api.centralmacatuba.qzz.io

# API pública (via SDK @centralmacatuba/api, incluído como dependência)
centralmacatuba api endpoints
centralmacatuba api health
centralmacatuba api status
centralmacatuba api health verify
centralmacatuba api avisos verify
centralmacatuba api calendario verify --param data=2026-12-04
centralmacatuba api calendario generate --year 2026 --format pdf
centralmacatuba api calendario generate --year 2026 --format pdf --return url
centralmacatuba api dominios verify
centralmacatuba api informacoes search --param p=Centro
centralmacatuba api jornal search Macatuba
centralmacatuba api links search --param termo=mapa
centralmacatuba api mapa search praça
centralmacatuba api novidades search --param q=atualização
centralmacatuba api paginas search --param q=serviços
centralmacatuba api redicionador verify --param url=https://example.com --param host=example.com
centralmacatuba api servicos
centralmacatuba api servicos cursos search --param q=tecnologia
centralmacatuba api servicos docs search --param q=API
centralmacatuba api servicos jogos search --param q=game
centralmacatuba api servicos streaming search --param tipo=radio
centralmacatuba api servicos streaming live verify
centralmacatuba api sos list-alerts
centralmacatuba api tempo verify
centralmacatuba api services
centralmacatuba api services search mapas
centralmacatuba api services export --output servicos.json

# CM ID (requer cliente nativo previamente cadastrado pela API Admin)
centralmacatuba config set id.clientId <client-id>
centralmacatuba id login
centralmacatuba id whoami
centralmacatuba id logout
# Se não houver acesso à frase secreta ou o cofre estiver ilegível:
centralmacatuba id logout --local-only

# Alias
cm doctor
cm id whoami
```

Opções globais:

- `--profile <name>`: seleciona um perfil existente para a execução atual.
- `--verbose`: habilita mensagens de diagnóstico sem expor parâmetros sensíveis.
- `--quiet`: suprime mensagens informativas não essenciais.
- `--no-color`: desativa cores.

Use `--json` para saída estruturada:

```sh
centralmacatuba --json doctor
centralmacatuba --json api endpoints
centralmacatuba --json api health
cm --json api services
```

## Configuração

`config list` lista os valores do perfil ativo (ou todos com `--all-profiles`) e `config validate` valida o JSON, o perfil ativo e a estrutura sem alterar o arquivo. `doctor --fix` cria somente o arquivo de configuração padrão quando ele ainda não existe; não sobrescreve arquivos inválidos nem altera configurações existentes.

A configuração é armazenada em:

- `$XDG_CONFIG_HOME/centralmacatuba/config.json`, quando `XDG_CONFIG_HOME` estiver definido;
- `~/.config/centralmacatuba/config.json`, caso contrário.

A preferência de idioma é global. Os demais valores são separados por perfil. O comando `centralmacatuba config set profile staging` seleciona ou cria um perfil. Chaves que parecem conter tokens, segredos, senhas, API keys ou credenciais são rejeitadas; não armazene segredos nesse arquivo.

O CM ID usa por padrão o emissor oficial `https://id.centralmacatuba.qzz.io`. Emissores personalizados são bloqueados por padrão. Para usar um emissor próprio, configure-o e habilite explicitamente a confiança no perfil ativo:

```sh
centralmacatuba config set id.issuer https://id.example.com
centralmacatuba config set id.allowCustomIssuer true
```

Todos os endpoints OIDC descobertos precisam permanecer na mesma origem HTTPS do emissor. A CLI mantém um único cofre CM ID por instalação; encerre a sessão do perfil atual antes de autenticar outro perfil. `id logout --local-only` remove o cofre local sem solicitar revogação remota.

## CM ID e segurança de sessão

O login usa OAuth 2.0 Device Authorization com descoberta OIDC do issuer `https://id.centralmacatuba.qzz.io`. A CLI não permite registro dinâmico de clientes: o cliente OAuth deve ser criado e configurado pela API Admin como aplicação nativa com o grant Device Authorization habilitado.

Configure o Client ID fornecido pela API Admin:

```sh
centralmacatuba config set id.clientId <client-id>
# Opcional, para homologação:
centralmacatuba config set id.issuer https://id.centralmacatuba.qzz.io
```

Após autorizar o dispositivo no navegador, a CLI valida a assinatura ES256 do ID Token, o issuer, a audience e a expiração. Access/refresh tokens são armazenados em um cofre local cifrado com AES-256-GCM e chave derivada por scrypt. A chave é protegida por uma senha local de pelo menos 12 caracteres, solicitada sem eco no terminal. Para execução não interativa, use `CM_ID_PASSPHRASE` por meio de um secret manager; evite mantê-la em arquivos ou histórico do shell.

O comando `id logout` remove o cofre local e solicita revogação remota quando o issuer anuncia um endpoint de revogação. A CLI não exibe tokens em comandos, saídas ou logs.

**Limite importante:** a API pública da Central Macatuba permanece anônima e não valida tokens CM ID atualmente. A CLI usa o SDK para consultas públicas sem autenticação; a sessão CM ID não é anexada às chamadas da API. A API privada não é exposta por esta CLI.

## Desenvolvimento

Requisitos: Node.js 22.22.2+ e pnpm 12.12.1.

```sh
pnpm install --frozen-lockfile
pnpm dev -- --help
pnpm api:sync:check
pnpm typecheck
pnpm test
pnpm build
pnpm test:smoke
```

O catálogo OpenAPI é sincronizado com o contrato público do SDK por `pnpm api:sync`; `pnpm api:sync:check` detecta divergências sem alterar arquivos. O CI valida essa sincronização e, em seguida, executa auditoria de dependências, typecheck, testes, build, smoke tests e verificação do pacote. O workflow manual `Sync pnpm lockfile` regenera e valida o lockfile em branches de trabalho. Dependências e GitHub Actions são acompanhadas pelo Dependabot.

As versões são gerenciadas com Changesets. Em pull requests para `principal`, o workflow de release publica previews pelo `pkg.pr.new`; a publicação estável é protegida pela variável de repositório `NPM_RELEASE_ENABLED=true` e requer Trusted Publishing do npm configurado para este workflow. Após a publicação no npm, o workflow reconcilia o GitHub Packages usando o mesmo tarball, sem recompilar o pacote.

## Integrações e segurança

Consulte [docs/integration-status.md](docs/integration-status.md) para os pré-requisitos externos do SDK e do CM ID. Consulte também [SECURITY.md](SECURITY.md) para reportar vulnerabilidades de forma privada.

## Estado

Em desenvolvimento ativo. A primeira versão estável (`0.1.0`) ainda não está publicada no npm; o SDK `@centralmacatuba/api` é dependência da CLI na versão exata `0.1.1`. O login CM ID deve ser ativado apenas após a homologação do respectivo projeto.

## Licença

MIT.


## Integrações operacionais

A CLI reúne consultas públicas dos serviços e catálogos do ecossistema:

```sh
# CM ID
cm id status
cm id verify

# Visão consolidada (Upptime + WebSocket Monitor)
cm status
cm status --group core
cm status --group host
cm status --group mcraft
cm --json status

# Mcraft — diretório de proxies e catálogos
cm mcraft network status
cm mcraft network list --limit 20
cm mcraft network search "paper survival" --limit 10
cm mcraft network get <proxy-id>
cm mcraft maps list
cm mcraft maps search parkour
cm mcraft maps get <map-id>
cm mcraft maps verify
cm mcraft mods list
cm mcraft mods search interface
cm mcraft mods get <mod-id>
cm mcraft mods verify
cm mcraft signal status
cm mcraft signal verify
cm mcraft p2p status

# HOST — consultas públicas
cm host status
cm host api health
cm host doctor

# Monitor de relays
cm monitor status
cm monitor services
cm monitor incidents
cm monitor history
cm monitor verify

# Recursos locais
cm completion bash
cm completion zsh
cm completion fish
cm completion powershell
cm update check
```

### Fontes de status

- `centralmacatuba/status` — Upptime dos serviços gerais e componentes Mcraft.
- `centralmacatuba/status-host` — Upptime da homepage, dashboard e dependências públicas do HOST.
- `centralmacatuba/websocket-monitor` — status observado por sondas de protocolo, histórico e incidentes dos relays.

O comando `monitor verify` verifica a disponibilidade, a estrutura e a atualização dos documentos `status`, `history` e `incidents` do WebSocket Monitor. Ele retorna código de saída diferente de zero quando algum documento está ausente, inválido ou com mais de 45 minutos. A leitura de status usa a SDK oficial `@centralmacatuba/status` (pin exato `0.1.0`); o comando `status` diferencia indisponibilidade de dados ausentes ou desatualizados, expõe `stateSince` (desde quando o serviço está neste estado, fonte Upptime) e trata serviços `disabled` do monitor como intencionais. Os percentuais do WebSocket Monitor representam a proporção das verificações efetivamente executadas, não uptime contínuo. A página pública do WebSocket Monitor precisa estar publicada e acessível para fornecer seus dados.

### Limites de segurança das integrações

A CLI consome APIs públicas do Mcraft Network, catálogos Maps/Mods e páginas públicas Upptime. `mcraft network search <termo>` usa a pesquisa textual nativa do diretório (`q`) e aceita `--limit`, `--software`, `--available-only` e `--cursor`; `network list --q` permanece disponível. O Mcraft Voice Chat não é exposto: é um serviço interno.

O grupo `host` começa com consultas públicas de status e saúde. As operações autenticadas de contas, domínios, bancos, e-mail, FTP e tickets dependem de um fluxo de autenticação nativo e de contratos próprios para a CLI. O PR #18 do HOST implementa login OIDC para o aplicativo web, não uma sessão nativa da CLI. O PR #19 implementa uma API Admin HMAC servidor-servidor; seu segredo não deve ser distribuído aos usuários da CLI. Essas operações serão adicionadas quando houver uma interface de usuário segura.

O comando `update check` consulta o pacote publicado no npm. `update install` e o atalho `self-update` instalam a versão mais recente com npm ou pnpm; só funcionarão após a publicação de `@centralmacatuba/cli`. `version`, `-v` e `--version` exibem a versão instalada.


## Integrações

`cm integrations` lista as integrações registradas, seu modo de acesso e os requisitos de ativação. A listagem é local e não representa uma verificação de disponibilidade em tempo real; use os comandos `verify`, `status` ou `doctor` de cada integração para testar os endpoints.

## Wiki e Fórum

Os grupos `wiki` e `forum` consultam conteúdo público dos espaços de documentação e comunidade da Central Macatuba. As operações são somente de leitura e não exigem credenciais.

### Wiki — MediaWiki / Miraheze

A integração utiliza a Action API pública em `https://centralmacatuba.miraheze.org/w/api.php`.

```sh
cm wiki status
cm wiki search "Central Macatuba"
cm wiki page "Página inicial"
cm wiki pages --prefix "Central" --limit 50
cm wiki pages --cursor "<nextCursor>"
cm wiki categories --limit 50
cm wiki categories --cursor "<nextCursor>"
cm wiki verify
```

### Fórum — Discourse

A integração utiliza os endpoints JSON públicos do Discourse em `https://centralmacatuba.discourse.group`.

```sh
cm forum status
cm forum categories  # inclui subcategorias públicas
cm forum topics --limit 20
cm forum topics --category avisos --limit 10
cm forum search "Central Macatuba"
cm forum topic 123
cm forum verify
```

`wiki pages` e `wiki categories` retornam `nextCursor`; informe esse valor em `--cursor` para continuar a paginação da API MediaWiki. Os limites de listagem e pesquisa são validados e limitados a 50 resultados. `forum topics --category` percorre as páginas disponíveis até atingir o limite. `forum topic` recupera publicações adicionais do fluxo, com saída limitada a 200 publicações e indicação explícita quando truncada.

Todas as consultas aceitam `--json` global para saída estruturada. A CLI não cria, edita ou modera páginas, tópicos, publicações ou categorias.
