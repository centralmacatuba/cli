# Estado das integrações externas

Este documento registra dependências de outros repositórios que condicionam a ativação das integrações da CLI.

## API pública e SDK

- Repositório: `centralmacatuba/api-sdk`.
- Pacote definido pelo SDK: `@centralmacatuba/api` (não `@centralmacatuba/api-sdk`).
- A implementação do SDK está no PR #1 e a publicação no npm ainda não está disponível.
- A CLI usa um adaptador tipado para carregar o SDK dinamicamente enquanto o pacote não está publicado.
- A cobertura declarada e testada da CLI inclui os 14 namespaces e os 31 métodos públicos do SDK; a lista exata pode ser consultada com `centralmacatuba api endpoints`.
- Namespaces cobertos: `health`, `avisos`, `calendario`, `dominios`, `informacoes`, `jornal`, `links`, `mapa`, `novidades`, `paginas`, `redicionador`, `servicos`, `sos` e `tempo`.
- A cobertura inclui recursos aninhados de `servicos.cursos`, `servicos.docs`, `servicos.jogos`, `servicos.streaming` e `servicos.streaming.live`.
- Os comandos de pesquisa aceitam parâmetros repetíveis por `--param chave=valor`; respostas JSON podem ser exportadas com `--output`.
- A geração de calendário aceita JSON, PDF e PNG; arquivos binários são gravados localmente.
- O comando SOS só envia o cabeçalho de consentimento de notificações quando `--notifications-granted` é informado explicitamente.
- Não existe uma segunda implementação HTTP dos endpoints na CLI: as chamadas são delegadas aos recursos do SDK.
- Decisão de arquitetura: quando o SDK estiver publicado, `@centralmacatuba/api` deve ser uma dependência normal de `@centralmacatuba/cli`, não uma `peerDependency`. Os comandos da API fazem parte da funcionalidade da CLI e não devem exigir instalação manual adicional.
- Até a publicação do SDK, os comandos `centralmacatuba api` exigem que o pacote esteja instalado no mesmo ambiente global/local da CLI.

Após a publicação do SDK, a dependência será adicionada a `dependencies` no manifesto da CLI. Durante a transição, ambos podem ser instalados no mesmo prefixo:

```sh
npm install --global @centralmacatuba/cli @centralmacatuba/api
```

## CM ID

- O provedor configura OAuth 2.0 Device Authorization e OIDC Discovery.
- A CLI descobre os endpoints no documento `/.well-known/openid-configuration`; não codifica rotas de token ou device authorization.
- A CLI não registra clientes OAuth dinamicamente.
- A aplicação precisa ser criada previamente pela API Admin como cliente nativo e receber o grant Device Authorization. O Client ID é configurado localmente em `id.clientId`.
- A CLI verifica assinatura EdDSA, issuer, audience, authorized party quando aplicável, expiração e correspondência do subject do UserInfo.
- A sessão é guardada em um vault cifrado com AES-256-GCM e chave derivada por scrypt. A senha do vault não é salva.
- O CM ID precisa estar implantado e homologado no ambiente configurado antes de ativar o fluxo de login.

## Limites de segurança

A API pública continua anônima e não valida tokens CM ID no estado atual. Portanto:

- A CLI não envia access tokens CM ID para endpoints públicos.
- O login CM ID não concede acesso à API privada.
- A API privada não é exposta por esta CLI.
- Nenhum comando administrativo é habilitado apenas por existir uma sessão CM ID.

A CLI deve manter esses limites até que cada resource server implemente e homologue validação de audience, scopes, revogação e demais controles de autorização.
