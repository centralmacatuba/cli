---
"@centralmacatuba/cli": patch
---

Migrar a leitura de status público para a SDK oficial `@centralmacatuba/status@0.1.0` (pin exato), removendo a implementação duplicada. Semântica nova: `stateSince` no Upptime (idade não marca mais `unknown`), estado `disabled` do WebSocket Monitor tratado como intencional e `checkedAt` só em fonte com checagem datada.
