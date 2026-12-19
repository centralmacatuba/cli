---
"@centralmacatuba/cli": patch
---

Configura o `client_id` gerado do cliente CLI registrado no CM ID como padrão (sem client_id pré-definido) e alinha o escopo padrão do login CM ID ao contrato do cliente CLI (`openid profile offline_access`, sem `email`) e melhora a degradação quando o CM ID ainda não está disponível: os comandos `id *` respondem uma mensagem clara de indisponibilidade (rede, timeout, HTTP 404/5xx, incluindo o 503 do launch gate) em vez de erro de rede genérico, e o login confirma o discovery antes de pedir a passphrase do cofre.
