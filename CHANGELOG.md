# @centralmacatuba/cli

## 0.1.5

### Patch Changes

- 0de9943: Migrar a leitura de status público para a SDK oficial `@centralmacatuba/status@0.1.0` (pin exato), removendo a implementação duplicada. Semântica nova: `stateSince` no Upptime (idade não marca mais `unknown`), estado `disabled` do WebSocket Monitor tratado como intencional e `checkedAt` só em fonte com checagem datada.

## 0.1.4

### Patch Changes

- a70bc12: Validar ID Tokens do CM ID com ES256 (antes EdDSA), conferindo `id_token_signing_alg_values_supported` do discovery e rejeitando outros algoritmos.

## 0.1.3

### Patch Changes

- 6c5da56: Adiciona `--return blob|url` ao `api calendario generate` (parâmetro `retorno` do contrato da api-sdk#22): para pdf/png, `blob` (padrão) salva o arquivo localmente e `url` devolve o JSON `{ano, formato, url}` com a URL pública no R2; `--return url` com `--format json` é rejeitado. O catálogo OpenAPI embutido passa a registrar `enum`/`default` dos parâmetros.

## 0.1.2

### Patch Changes

- f492bb4: Configura o `client_id` gerado do cliente CLI registrado no CM ID como padrão (sem client_id pré-definido) e alinha o escopo padrão do login CM ID ao contrato do cliente CLI (`openid profile offline_access`, sem `email`) e melhora a degradação quando o CM ID ainda não está disponível: os comandos `id *` respondem uma mensagem clara de indisponibilidade (rede, timeout, HTTP 404/5xx, incluindo o 503 do launch gate) em vez de erro de rede genérico, e o login confirma o discovery antes de pedir a passphrase do cofre.

## 0.1.1

### Patch Changes

- 30776fa: Atualiza dependências de runtime: commander 15.1.0 e @inquirer/prompts 9.0.0.

## 0.1.0

### Minor Changes

- Introduce the Central Macatuba CLI foundation and its public command surface: localized Brazilian Portuguese and English interface with persistent language selection; profile-aware configuration, diagnostics, structured output, and safe secret handling; CM ID OAuth 2.0 Device Authorization/OIDC login with an encrypted local credential vault; and complete command coverage for the 31 public API SDK methods across 14 namespaces, including JSON export and calendar file generation.

  Harden dependency management and CI with patched test/build dependencies, lockfile overrides, frozen installs, dependency auditing, Node.js 22/24 validation, typechecking, tests, build, smoke tests, and package-content checks. Add Changesets-based release automation, npm Trusted Publishing safeguards, GitHub Packages publication/reconciliation using the exact npm tarball, and pull-request preview publishing through pkg.pr.new. Document installation, commands, security boundaries, external integration prerequisites, and development/release workflows.

- Add CM ID diagnostics, Mcraft and HOST command groups, aggregated status, monitoring, Wiki and Forum read-only integrations, monitor document verification, Mcraft Network search, contextual shell completion, self-update, integration inventory, safe doctor repair and configuration inspection/validation.

- Generate API commands from the SDK OpenAPI contract and validate required query parameters and SDK operation coverage.

- Depend on the published `@centralmacatuba/api@^0.1.0` SDK as a normal dependency, so the `api` commands work from a plain CLI install without a separate SDK installation.
