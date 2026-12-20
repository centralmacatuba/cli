---
"@centralmacatuba/cli": patch
---

Validar ID Tokens do CM ID com ES256 (antes EdDSA), conferindo `id_token_signing_alg_values_supported` do discovery e rejeitando outros algoritmos.
