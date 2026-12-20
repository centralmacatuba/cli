# Estado das integrações externas

Este documento registra dependências de outros repositórios que condicionam a ativação das integrações da CLI.

## API pública e SDK

- Repositório: `centralmacatuba/api-sdk`.
- Pacote definido pelo SDK: `@centralmacatuba/api` (não `@centralmacatuba/api-sdk`).
- O SDK `@centralmacatuba/api@0.1.1` está publicado no npm (2026-12-19, changeset patch da api-sdk#22); a CLI declara a versão exata `0.1.1` como dependência normal, com o `pnpm-lock.yaml` fechado nessa versão.
- A CLI carrega o SDK da sua própria árvore de dependências (com fallback para o prefixo global) e valida em runtime que os métodos do SDK correspondem a todas as operações GET do catálogo OpenAPI gerado.
- O catálogo da CLI é gerado de `openapi/openapi.json` do SDK; namespaces, métodos, paths, operationIds e parâmetros não são mantidos em uma lista manual separada. `pnpm api:sync` atualiza o catálogo e `pnpm api:sync:check` verifica drift.
- A geração transforma os segmentos de rota em namespaces e converte ações conhecidas em aliases estáveis em inglês (`verificar` → `verify`, `pesquisar` → `search`, `gerar` → `generate`); aliases e handlers especiais permanecem na camada CLI.
- A cobertura inclui recursos aninhados de `servicos.cursos`, `servicos.docs`, `servicos.jogos`, `servicos.streaming` e `servicos.streaming.live`.
- Os comandos de pesquisa aceitam parâmetros repetíveis por `--param chave=valor`; respostas JSON podem ser exportadas com `--output`.
- A geração de calendário aceita JSON, PDF e PNG; arquivos binários são gravados localmente. Para pdf/png, `--return blob` (padrão) baixa o arquivo e `--return url` devolve o JSON `{ano, formato, url}` com a URL pública padronizada no R2; `--return url` com `--format json` é rejeitado localmente (a API responde 400). O parâmetro `retorno` veio do contrato da api-sdk#22, mergeada e publicada no SDK `0.1.1`; o catálogo está sincronizado com a `principal` do api-sdk (`pnpm api:sync:check`) e a dependência está fixada na versão exata `0.1.1`.
- O comando SOS só envia o cabeçalho de consentimento de notificações quando `--notifications-granted` é informado explicitamente.
- Não existe uma segunda implementação HTTP dos endpoints na CLI: as chamadas são delegadas aos recursos do SDK.
- Decisão de arquitetura: `@centralmacatuba/api` é uma dependência normal de `@centralmacatuba/cli`, não uma `peerDependency`. Os comandos da API fazem parte da funcionalidade da CLI e não exigem instalação manual adicional.
- Os comandos `centralmacatuba api` funcionam a partir de uma instalação simples da CLI.

```sh
npm install --global @centralmacatuba/cli
```

## CM ID

- O provedor configura OAuth 2.0 Device Authorization e OIDC Discovery.
- A CLI descobre os endpoints no documento `/.well-known/openid-configuration`; não codifica rotas de token ou device authorization.
- A CLI não registra clientes OAuth dinamicamente.
- A CLI usa o Client ID gerado do cliente oficial registrado no CM ID (`mBsfwLdpVGOtFgIKeRrAuTHhlGRzGgAN`, cliente público nativo) como padrão; não há Client ID pré-definido. Um valor definido pelo usuário em `id.clientId` no perfil ativo substitui esse padrão.
- O cliente oficial já está registrado no CM ID como cliente nativo com os grants Device Authorization e Refresh Token, escopos `openid profile offline_access` e subject pairwise; a CLI não cria registros OAuth automaticamente.
- Para usar um cliente próprio: `centralmacatuba config set id.clientId <client-id>`. Para voltar ao padrão, remova `id.clientId` da configuração do perfil.
- A CLI verifica assinatura ES256, issuer, audience, authorized party quando aplicável, expiração e correspondência do subject do UserInfo.
- A sessão é guardada em um vault cifrado com AES-256-GCM e chave derivada por scrypt. A senha do vault não é salva.
- O CM ID precisa estar implantado e homologado no ambiente configurado antes de ativar o fluxo de login.

## Limites de segurança

A API pública continua anônima e não valida tokens CM ID no estado atual. Portanto:

- A CLI não envia access tokens CM ID para endpoints públicos.
- O login CM ID não concede acesso à API privada.
- A API privada não é exposta por esta CLI.
- Nenhum comando administrativo é habilitado apenas por existir uma sessão CM ID.

A CLI deve manter esses limites até que cada resource server implemente e homologue validação de audience, scopes, revogação e demais controles de autorização.


## Integrações de serviços e monitoramento

A CLI agora oferece consultas públicas a:

- `centralmacatuba/status` e `centralmacatuba/status-host`: a leitura é feita pela SDK oficial `@centralmacatuba/status` (pin exato `0.1.0`), que lê o `.upptimerc.yml` público de cada repositório, descobre dinamicamente os monitores ativos em `sites` e consulta os respectivos `history/<slug>.yml`. Novos monitores entram automaticamente na CLI após a atualização da configuração e a publicação do histórico pelo Upptime; entradas comentadas são ignoradas.
- `centralmacatuba/websocket-monitor`, consumindo `data/status.json`, `data/history.json` e `data/incidents.json` da página pública. A página só estará disponível depois que o PR de implementação for integrado e o GitHub Pages estiver habilitado.
- Mcraft Network: API pública de descoberta e endpoint de prontidão. `network search <termo>` consulta o parâmetro nativo `q` de `/v1/proxies`, com suporte a limite, software, disponibilidade e cursor.
- Mcraft Maps e Mods: catálogos JSON públicos e somente leitura.

O comando `monitor verify` consulta os três documentos públicos (`status`, `history` e `incidents`) em paralelo, valida seus contratos básicos e exige `generatedAt` com até 45 minutos; falhas de rede, schema incompatível ou dados antigos resultam em código de saída diferente de zero. Os grupos `core`, `host` e `mcraft` são derivados da lista de monitores dos dois repositórios (os serviços Mcraft são identificados pelo slug/nome/URL). No Upptime, o `lastUpdated` é desde quando o serviço está neste estado (`stateSince`), não a última checagem: idade sozinha não marca `unknown`/`stale`. O WebSocket Monitor publica checagem datada e é avaliado pelo seu próprio limite de frescor (`staleAfterMs`, 15 min); serviços `disabled` do monitor são intencionais, sem stale e últimos na prioridade do estado geral. Falta de dados nunca é interpretada como disponibilidade nem como indisponibilidade.

O grupo HOST expõe apenas status e health checks nesta etapa. O login OIDC do PR #18 é destinado ao aplicativo web e não fornece uma sessão nativa para CLI. A API Admin HMAC do PR #19 é uma integração servidor-servidor; seu segredo não deve ser distribuído aos usuários. Operações de conta e hospedagem aguardam um contrato de autenticação apropriado para clientes nativos.


## Wiki — MediaWiki / Miraheze

- Espaço: `https://centralmacatuba.miraheze.org`.
- API: Action API pública em `/w/api.php`.
- Consultas implementadas: informações do site, pesquisa de páginas, leitura de página, listagem de páginas e categorias, verificação da API.
- A integração é anônima e somente de leitura; nenhuma credencial ou token de edição é solicitado.

## Fórum — Discourse

- Espaço: `https://centralmacatuba.discourse.group`.
- API: endpoints JSON públicos do Discourse.
- Consultas implementadas: informações do site, categorias, tópicos recentes ou por categoria, pesquisa e leitura de tópico/publicações, verificação dos endpoints públicos.
- A integração é anônima e somente de leitura; não cria tópicos, respostas ou categorias e não executa moderação.

As integrações são independentes do CM ID. A CLI não transmite tokens de sessão para Miraheze ou Discourse.


## Comandos de manutenção da CLI

- `self-update` é um alias de alto nível para o fluxo já existente `update install`; ambos consultam a versão publicada antes de instalar e aceitam `--manager npm|pnpm`.
- `integrations` lista as integrações conhecidas, os modos de acesso e requisitos de ativação. A listagem é um inventário local, não uma sonda de disponibilidade.
- `doctor --fix` cria o arquivo de configuração padrão somente quando ele está ausente. Não sobrescreve JSON inválido, não apaga perfis e não tenta corrigir incompatibilidades do Node.js.
- `config validate` valida o arquivo persistido sem aplicar o override temporário `CM_PROFILE`; `config list` lista configurações do perfil ativo ou de todos os perfis com `--all-profiles`, sempre redigindo chaves sensíveis.
- `version`, `-v` e `--version` exibem a versão do pacote instalado.
