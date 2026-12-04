# Estado das integrações externas

Este documento registra dependências de outros repositórios que condicionam a ativação das integrações da CLI.

## API pública e SDK

- Repositório: `centralmacatuba/api-sdk`.
- Pacote definido pelo SDK: `@centralmacatuba/api` (não `@centralmacatuba/api-sdk`).
- A implementação do SDK está no PR #1 e a publicação no npm ainda não está disponível.
- A CLI usa atualmente um adaptador dinâmico e ainda não declara o SDK no manifesto porque a versão npm não está publicada.
- Decisão de arquitetura: quando o SDK estiver publicado, `@centralmacatuba/api` deve ser uma dependência normal de `@centralmacatuba/cli`, não uma `peerDependency`: os comandos da API fazem parte da funcionalidade própria da CLI e não devem exigir instalação manual adicional.
- Até essa publicação, os comandos `centralmacatuba api` exigem que o SDK esteja instalado no mesmo ambiente global/local da CLI.
- O adaptador chama os recursos exportados pelo SDK: `health.verificar`, `servicos.verificar/pesquisar`, `jornal.pesquisar`, `tempo.verificar` e `mapa.pesquisar`.
- Não existe uma segunda implementação HTTP dos endpoints na CLI.

Após a publicação do SDK, a dependência será promovida para `dependencies` no manifesto da CLI; então bastará instalar `@centralmacatuba/cli`. Durante a transição, ambos podem ser instalados no mesmo prefixo: 

```sh
npm install --global @centralmacatuba/cli @centralmacatuba/api
```

## CM ID

- O código do provedor nesta linha de desenvolvimento configura OAuth Device Authorization e OIDC Discovery.
- A CLI descobre os endpoints no documento `/.well-known/openid-configuration`; não codifica rotas de token/device authorization.
- A CLI não registra clientes OAuth dinamicamente.
- A aplicação precisa ser criada previamente pela API Admin como cliente nativo e receber o grant Device Authorization. O Client ID é configurado localmente em `id.clientId`.
- A CLI verifica assinatura EdDSA, issuer, audience, authorized party quando aplicável, expiração e correspondência do subject do UserInfo.
- A sessão é guardada em um vault cifrado localmente com AES-256-GCM e chave derivada por scrypt. A senha do vault não é salva.
- O CM ID precisa estar implantado e homologado no ambiente configurado antes de ativar o fluxo de login.

## Limites de segurança

A API pública continua anônima e não valida tokens CM ID no estado atual. Portanto:

- A CLI não envia access tokens CM ID para endpoints públicos.
- O login CM ID não concede acesso à API privada.
- A API privada não é exposta por esta CLI.
- Nenhum comando administrativo é habilitado apenas por existir uma sessão CM ID.

A CLI deve manter esses limites até que cada resource server implemente e homologue validação de audience, scopes, revogação e demais controles de autorização.
