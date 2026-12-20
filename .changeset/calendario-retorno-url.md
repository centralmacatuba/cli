---
"@centralmacatuba/cli": patch
---

Adiciona `--return blob|url` ao `api calendario generate` (parâmetro `retorno` do contrato da api-sdk#22): para pdf/png, `blob` (padrão) salva o arquivo localmente e `url` devolve o JSON `{ano, formato, url}` com a URL pública no R2; `--return url` com `--format json` é rejeitado. O catálogo OpenAPI embutido passa a registrar `enum`/`default` dos parâmetros.
