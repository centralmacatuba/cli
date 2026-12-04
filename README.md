# Central Macatuba CLI

> A interface oficial de linha de comando para desenvolvedores e operadores interagirem com o ecossistema Central Macatuba.

A Central Macatuba é um projeto independente, sem vínculo com a Prefeitura Municipal de Macatuba. Este repositório contém o planejamento da CLI oficial do ecossistema.

- **Repositório:** [centralmacatuba/cli](https://github.com/centralmacatuba/cli)
- **Pacote npm planejado:** `@centralmacatuba/cli`
- **Executável principal:** `centralmacatuba`  
- **Alias:** `cm`
- **Linguagem:** TypeScript
- **Runtime-alvo:** Node.js 22 ou superior
- **Distribuição:** npm

## Visão

A CLI será uma interface unificada, modular e extensível para consultar e operar os serviços da Central Macatuba a partir do terminal. Ela deverá reutilizar SDKs e contratos existentes, evitando duplicar regras de negócio ou implementar clientes concorrentes.

## Princípios

1. **SDK-first:** usar `@centralmacatuba/api` como integração principal com a API sempre que a funcionalidade estiver coberta pelo SDK.
2. **API como autoridade:** regras de negócio, autorização e validação de operações permanecem nos serviços de backend.
3. **Segurança por padrão:** autenticação via CM ID quando disponível, PKCE para fluxos OAuth apropriados, armazenamento seguro de tokens e nenhuma credencial em texto puro.
4. **Público e privado separados:** comandos públicos devem funcionar sem login; operações privadas exigem identidade e autorização.
5. **Automação-friendly:** oferecer saída JSON estável, códigos de saída previsíveis e opções como `--quiet`, `--verbose` e `--no-color`.
6. **Modularidade:** cada domínio de comandos deve ser isolado e poder evoluir sem acoplar toda a CLI.
7. **Compatibilidade:** documentar versões mínimas do Node.js e testar compatibilidade com as versões suportadas do SDK.
8. **Independência institucional:** não sugerir nem declarar vínculo com a Prefeitura Municipal de Macatuba.

## Escopo funcional planejado

| Domínio | Exemplos de comandos | Escopo |
| --- | --- | --- |
| Core | `centralmacatuba --help`, `centralmacatuba --version`, `centralmacatuba doctor` (alias: `cm`) | Ajuda, versão e diagnóstico local |
| Configuração | `cm config path`, `cm config get`, `cm config set` | Preferências locais não secretas e perfis |
| API | `cm api status`, `cm api request` | Integração com a API por meio do SDK |
| Identidade | `cm id login`, `cm id logout`, `cm id whoami` | Autenticação e sessão via CM ID |
| Serviços | `cm services list`, `cm services status` | Descoberta e estado dos serviços |
| Jornal | `cm jornal status` | Integração com o Jornal |
| Tempo | `cm tempo current` | Informações meteorológicas |
| Mapa | `cm mapa list`, `cm mapa info` | Catálogo e metadados de mapas |
| Mcraft | `cm mcraft status`, `cm mcraft network` | Serviços e infraestrutura Mcraft |
| SOS | `cm sos status` | Estado e integração do SOS |
| Documentação | `cm docs`, `cm docs openapi` | Acesso à documentação e contratos |

Os comandos específicos de domínio só serão implementados quando houver API, contrato ou integração estável para sustentá-los. A CLI não deve inventar endpoints.

## Experiência de uso

Exemplos ilustrativos do destino da interface:

```sh
centralmacatuba doctor
centralmacatuba services list
centralmacatuba api status
centralmacatuba id login
centralmacatuba mapa list --json
centralmacatuba mcraft status --profile production

# Alias curto
cm doctor
cm services list
```

Opções globais planejadas:

- `--json`: saída estruturada para scripts e pipelines.
- `--profile <name>`: seleciona um perfil de configuração.
- `--verbose`: diagnóstico detalhado.
- `--quiet`: reduz mensagens não essenciais.
- `--no-color`: desativa cores.
- `--yes`: confirma operações não destrutivas quando aplicável; operações perigosas ainda exigirão confirmação explícita.

## Arquitetura proposta

```text
src/
├── commands/       # Comandos agrupados por domínio
├── core/           # Configuração, erros, logger e output
├── auth/           # Integração futura com CM ID
├── integrations/   # Adaptadores para SDK e serviços
├── utils/          # Utilitários compartilhados
└── index.ts        # Bootstrap do programa
```

A CLI será um consumidor dos contratos públicos. O pacote `@centralmacatuba/api` será a dependência preferencial para operações da API. Integrações que ainda não estejam disponíveis no SDK deverão ser isoladas em adaptadores e documentadas, sem copiar modelos ou regras de negócio privadas.

## Tecnologias planejadas

| Área | Escolha |
| --- | --- |
| Linguagem | TypeScript |
| Runtime | Node.js 22+ |
| Framework CLI | Commander.js |
| Validação | Zod, quando houver entrada/configuração que justifique schema |
| Prompts | `@inquirer/prompts`, apenas para fluxos interativos |
| Testes | Vitest |
| Build | tsup |
| Gerenciador de pacotes | pnpm |
| Distribuição | npm |
| Documentação | Markdown inicialmente; VitePress quando necessário |

Dependências serão adicionadas conforme o uso real, evitando bibliotecas desnecessárias na base.

## Plano de implementação

### Fase 1 — Foundation
- [ ] Estrutura TypeScript e build.
- [ ] Executável principal `centralmacatuba` e alias `cm`, com ajuda e versão.
- [ ] Comando `doctor` para verificar runtime e ambiente.
- [ ] Configuração local com perfis e validação.
- [ ] Tratamento centralizado de erros e códigos de saída.
- [ ] Saída legível e JSON.
- [ ] Testes automatizados e CI.

### Fase 2 — API e SDK
- [ ] Aguardar merge/publicação do SDK `@centralmacatuba/api` e validar compatibilidade do pacote.
- [ ] Integrar `@centralmacatuba/api` como cliente principal.
- [ ] Verificar compatibilidade com versões do SDK.
- [ ] Adicionar `cm api status` e chamadas explicitamente suportadas pelo contrato.
- [ ] Documentar autenticação por API key/client credentials apenas para contextos apropriados, sem expor segredos.

### Fase 3 — CM ID
- [ ] Confirmar cadastro administrativo do cliente nativo da CLI com Device Authorization.
- [ ] Homologar discovery OIDC, Device Authorization e token polling contra o CM ID.
- [ ] Validar ID Token (assinatura EdDSA, issuer, audience e expiração).
- [ ] Homologar renovação, UserInfo, revogação e cofre local cifrado.

### Fase 4 — Ecossistema
- [ ] Descoberta e status de serviços.
- [ ] Integrações com Jornal, Tempo, Mapa, SOS e Informações.
- [ ] Integrações com Mcraft Signal, Network e serviços relacionados.
- [ ] Documentar requisitos e disponibilidade de cada integração.

### Fase 5 — Distribuição e extensibilidade
- [ ] Publicação automatizada e provenance no npm.
- [ ] Política de versionamento e changelog.
- [ ] Atualização segura e verificação de versão.
- [ ] Avaliar sistema de plugins/extensões somente quando houver casos concretos.

## Qualidade, segurança e manutenção

- Testes unitários e de integração para cada domínio.
- Lint, typecheck e build na CI.
- Auditoria de dependências e revisão de scripts de instalação.
- Dependências e Actions com versões fixadas; workflows sem execução desnecessária.
- Segredos apenas em armazenamento seguro do sistema operacional ou mecanismos próprios de CI.
- Redação de logs sem tokens, chaves ou dados sensíveis.
- Sem operações administrativas implícitas ou destrutivas.
- Documentação de compatibilidade, suporte e limitações.

## Fora do escopo inicial

- Substituir o SDK ou a API.
- Reimplementar regras de negócio no terminal.
- Administrar infraestrutura diretamente por credenciais de servidor.
- Incluir comandos para serviços sem contrato estável.
- Criar autenticação própria independente do CM ID.

## Critérios para considerar a Foundation concluída

A primeira versão estará pronta quando for possível instalar/compilar o pacote, executar `cm --help`, `cm --version`, `cm doctor` e comandos básicos de configuração, obter saídas previsíveis para humanos e automações, e validar tudo por testes e CI.

---

Este documento é o planejamento inicial. O escopo poderá evoluir conforme os contratos e serviços do ecossistema forem disponibilizados.
