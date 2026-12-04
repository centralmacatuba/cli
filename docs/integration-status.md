# Estado das integrações externas

Este documento registra dependências de outros repositórios que condicionam a ativação das integrações da CLI.

## API pública e SDK

- Repositório: `centralmacatuba/api-sdk`.
- Pacote definido pelo SDK: `@centralmacatuba/api` (não `@centralmacatuba/api-sdk`).
- A implementação do SDK está no PR #1 e a publicação no npm ainda não está disponível.
- A CLI usa um adaptador dinâmico e não declara o SDK como dependência de instalação, pois ele ainda não está publicado. Isso mantém a instalação da CLI independente do ciclo de release do SDK. Os comandos `centralmacatuba api` só ficam operacionais quando o pacote está instalado no mesmo ambiente global/local da CLI.
- O adaptador chama os recursos exportados pelo SDK: `health.verificar`, `servicos.verificar/pesquisar`, `jornal.pesquisar`, `tempo.verificar` e `mapa.pesquisar`.
- Não existe uma segunda implementação HTTP dos endpoints na CLI.

Quando o SDK for publicado, instalar ambos no mesmo prefixo:

```sh
npm install --global @centralmacatuba/cli @centralmacatuba/api
```

## CM ID

- Repositório: `centralmacatuba/id`.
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
