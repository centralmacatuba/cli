// Generated from @centralmacatuba/api/openapi/openapi.json. Do not edit manually.
// Regenerate with: pnpm api:sync

export interface ApiOperationParameter {
  readonly name: string;
  readonly in: "query" | "header";
  readonly required: boolean;
  readonly description: string;
  readonly type: string;
  readonly format?: string;
  readonly enum?: readonly (string | number | boolean)[];
  readonly default?: string | number | boolean;
}

export interface ApiOperation {
  readonly operationId: string;
  readonly namespace: string;
  readonly method: string;
  readonly path: string;
  readonly httpMethod: string;
  readonly command: string;
  readonly summary: string;
  readonly description: string;
  readonly parameters: readonly ApiOperationParameter[];
}

export const API_OPENAPI_VERSION = "3.1.2";
export const API_CONTRACT_VERSION = "1.1.2";
export const API_OPENAPI_SOURCE = "@centralmacatuba/api/openapi/openapi.json";

export const API_COMMANDS = [
  {
    "operationId": "avisos_verificar",
    "namespace": "avisos",
    "method": "verificar",
    "path": "/api/avisos/verificar",
    "httpMethod": "GET",
    "command": "avisos verify",
    "summary": "verificar",
    "description": "Retorna os avisos ativos e dentro do prazo.",
    "parameters": []
  },
  {
    "operationId": "calendario_verificar",
    "namespace": "calendario",
    "method": "verificar",
    "path": "/api/calendario/verificar",
    "httpMethod": "GET",
    "command": "calendario verify",
    "summary": "verificar",
    "description": "Consulta eventos do calendário.",
    "parameters": [
      {
        "name": "data",
        "in": "query",
        "required": false,
        "description": "Data do calendário no formato AAAA-MM-DD. Se omitida, o endpoint usa a data atual do servidor.",
        "type": "string",
        "format": "date"
      },
      {
        "name": "page",
        "in": "query",
        "required": false,
        "description": "Número da página (base 1). Padrão: 1.",
        "type": "integer"
      },
      {
        "name": "limit",
        "in": "query",
        "required": false,
        "description": "Quantidade máxima de registros por página. Padrão: 20; máximo: 100.",
        "type": "integer"
      }
    ]
  },
  {
    "operationId": "calendario_gerar",
    "namespace": "calendario",
    "method": "gerar",
    "path": "/api/calendario/gerar",
    "httpMethod": "GET",
    "command": "calendario generate",
    "summary": "gerar",
    "description": "Gera o calendário anual em JSON, PDF ou PNG. Para pdf/png, retorno=blob (padrão) devolve o arquivo e retorno=url devolve JSON com a URL pública padronizada do arquivo no R2.",
    "parameters": [
      {
        "name": "ano",
        "in": "query",
        "required": false,
        "description": "Ano do calendário. Se omitido, usa o ano atual do servidor.",
        "type": "integer"
      },
      {
        "name": "formato",
        "in": "query",
        "required": false,
        "description": "",
        "type": "string",
        "enum": [
          "json",
          "pdf",
          "png"
        ],
        "default": "json"
      },
      {
        "name": "retorno",
        "in": "query",
        "required": false,
        "description": "Somente para formato=pdf ou png: blob devolve o arquivo; url garante o arquivo no R2 e devolve JSON com ano, formato e url. Com formato=json, retorno=url responde 400.",
        "type": "string",
        "enum": [
          "blob",
          "url"
        ],
        "default": "blob"
      }
    ]
  },
  {
    "operationId": "dominios_verificar",
    "namespace": "dominios",
    "method": "verificar",
    "path": "/api/dominios/verificar",
    "httpMethod": "GET",
    "command": "dominios verify",
    "summary": "verificar",
    "description": "Consulta informações de domínio.",
    "parameters": []
  },
  {
    "operationId": "informacoes_pesquisar",
    "namespace": "informacoes",
    "method": "pesquisar",
    "path": "/api/informacoes/pesquisar",
    "httpMethod": "GET",
    "command": "informacoes search",
    "summary": "pesquisar",
    "description": "Pesquisa informações públicas.",
    "parameters": [
      {
        "name": "p",
        "in": "query",
        "required": false,
        "description": "",
        "type": "string"
      },
      {
        "name": "filtro",
        "in": "query",
        "required": false,
        "description": "",
        "type": "string",
        "enum": [
          "nome",
          "tipo",
          "bairro",
          "zona"
        ],
        "default": "nome"
      },
      {
        "name": "page",
        "in": "query",
        "required": false,
        "description": "Número da página (base 1). Padrão: 1.",
        "type": "integer"
      },
      {
        "name": "limit",
        "in": "query",
        "required": false,
        "description": "Quantidade máxima de registros por página. Padrão: 20; máximo: 100.",
        "type": "integer"
      }
    ]
  },
  {
    "operationId": "informacoes_verificar",
    "namespace": "informacoes",
    "method": "verificar",
    "path": "/api/informacoes/verificar",
    "httpMethod": "GET",
    "command": "informacoes verify",
    "summary": "verificar",
    "description": "Consulta informações. funcao=tudo retorna lista paginada; funcao=uma exige id ou nome e retorna um registro. Parâmetros inválidos retornam HTTP 400 e registro inexistente HTTP 404.",
    "parameters": [
      {
        "name": "funcao",
        "in": "query",
        "required": false,
        "description": "",
        "type": "string",
        "enum": [
          "tudo",
          "uma"
        ],
        "default": "tudo"
      },
      {
        "name": "id",
        "in": "query",
        "required": false,
        "description": "",
        "type": "integer"
      },
      {
        "name": "nome",
        "in": "query",
        "required": false,
        "description": "",
        "type": "string"
      },
      {
        "name": "page",
        "in": "query",
        "required": false,
        "description": "Página da listagem (base 1). Padrão 1; ignorado em consultas individuais.",
        "type": "integer"
      },
      {
        "name": "limit",
        "in": "query",
        "required": false,
        "description": "Itens por página. Padrão 20; máximo 100.",
        "type": "integer"
      }
    ]
  },
  {
    "operationId": "jornal_pesquisar",
    "namespace": "jornal",
    "method": "pesquisar",
    "path": "/api/jornal/pesquisar",
    "httpMethod": "GET",
    "command": "jornal search",
    "summary": "pesquisar",
    "description": "Pesquisa notícias. q é obrigatório e não pode ser vazio; filtro aceita criador, titulo, subtitulo, conteudo ou tudo. page e limit controlam a página atual.",
    "parameters": [
      {
        "name": "q",
        "in": "query",
        "required": true,
        "description": "Termo de pesquisa obrigatório e não vazio.",
        "type": "string"
      },
      {
        "name": "filtro",
        "in": "query",
        "required": false,
        "description": "",
        "type": "string",
        "enum": [
          "criador",
          "titulo",
          "subtitulo",
          "conteudo",
          "tudo"
        ],
        "default": "tudo"
      },
      {
        "name": "page",
        "in": "query",
        "required": false,
        "description": "Número da página (base 1). Padrão: 1.",
        "type": "integer"
      },
      {
        "name": "limit",
        "in": "query",
        "required": false,
        "description": "Quantidade máxima de registros por página. Padrão: 20; máximo: 100.",
        "type": "integer"
      }
    ]
  },
  {
    "operationId": "jornal_verificar",
    "namespace": "jornal",
    "method": "verificar",
    "path": "/api/jornal/verificar",
    "httpMethod": "GET",
    "command": "jornal verify",
    "summary": "verificar",
    "description": "funcao=todas retorna notícias paginadas; funcao=uma com id positivo retorna uma notícia. Parâmetros inválidos retornam HTTP 400 e notícia inexistente HTTP 404.",
    "parameters": [
      {
        "name": "funcao",
        "in": "query",
        "required": false,
        "description": "",
        "type": "string",
        "enum": [
          "todas",
          "uma"
        ],
        "default": "todas"
      },
      {
        "name": "id",
        "in": "query",
        "required": false,
        "description": "",
        "type": "integer"
      },
      {
        "name": "page",
        "in": "query",
        "required": false,
        "description": "Página da listagem (base 1). Padrão 1; ignorado em consultas individuais.",
        "type": "integer"
      },
      {
        "name": "limit",
        "in": "query",
        "required": false,
        "description": "Itens por página. Padrão 20; máximo 100.",
        "type": "integer"
      }
    ]
  },
  {
    "operationId": "links_pesquisar",
    "namespace": "links",
    "method": "pesquisar",
    "path": "/api/links/pesquisar",
    "httpMethod": "GET",
    "command": "links search",
    "summary": "pesquisar",
    "description": "Pesquisa links públicos.",
    "parameters": [
      {
        "name": "termo",
        "in": "query",
        "required": false,
        "description": "",
        "type": "string"
      },
      {
        "name": "page",
        "in": "query",
        "required": false,
        "description": "Número da página (base 1). Padrão: 1.",
        "type": "integer"
      },
      {
        "name": "limit",
        "in": "query",
        "required": false,
        "description": "Quantidade máxima de registros por página. Padrão: 20; máximo: 100.",
        "type": "integer"
      }
    ]
  },
  {
    "operationId": "links_verificar",
    "namespace": "links",
    "method": "verificar",
    "path": "/api/links/verificar",
    "httpMethod": "GET",
    "command": "links verify",
    "summary": "verificar",
    "description": "Consulta links públicos. Somente funcao=tudo e funcao=uma são públicos; as solicitações pendentes de moderação não são expostas pela API pública.",
    "parameters": [
      {
        "name": "funcao",
        "in": "query",
        "required": false,
        "description": "Escolhe entre a lista de links ou um link por ID. Solicitações pendentes não fazem parte da API pública.",
        "type": "string",
        "enum": [
          "tudo",
          "uma"
        ],
        "default": "tudo"
      },
      {
        "name": "id",
        "in": "query",
        "required": false,
        "description": "ID obrigatório quando funcao=uma.",
        "type": "integer"
      }
    ]
  },
  {
    "operationId": "mapa_pesquisar",
    "namespace": "mapa",
    "method": "pesquisar",
    "path": "/api/mapa/pesquisar",
    "httpMethod": "GET",
    "command": "mapa search",
    "summary": "pesquisar",
    "description": "Pesquisa pontos do mapa por termo e campo ou consulta diretamente a área visível. Aceita bounding box opcional (min_lat, min_lng, max_lat, max_lng), enviada completa, para limitar os resultados. Sem q, a bounding box é obrigatória. O zoom deve estar entre 0 e 22 e, quando limit não é informado, ajusta o limite padrão da página: 20 (zoom 0–8), 50 (9–13) ou 100 (14–22).",
    "parameters": [
      {
        "name": "q",
        "in": "query",
        "required": false,
        "description": "Termo opcional. Se omitido, é obrigatório informar a bounding box completa para consultar os pontos da área visível.",
        "type": "string"
      },
      {
        "name": "filtro",
        "in": "query",
        "required": false,
        "description": "",
        "type": "string",
        "enum": [
          "nome",
          "tipo",
          "criador",
          "descricao",
          "tudo"
        ],
        "default": "tudo"
      },
      {
        "name": "page",
        "in": "query",
        "required": false,
        "description": "Número da página (base 1). Padrão: 1.",
        "type": "integer"
      },
      {
        "name": "limit",
        "in": "query",
        "required": false,
        "description": "Quantidade máxima de pontos por página. Máximo: 100. Quando omitido, o valor padrão depende do zoom.",
        "type": "integer"
      },
      {
        "name": "min_lat",
        "in": "query",
        "required": false,
        "description": "Latitude mínima do retângulo visível. Deve ser enviada junto com os outros três limites.",
        "type": "number"
      },
      {
        "name": "min_lng",
        "in": "query",
        "required": false,
        "description": "Longitude mínima do retângulo visível. Deve ser enviada junto com os outros três limites.",
        "type": "number"
      },
      {
        "name": "max_lat",
        "in": "query",
        "required": false,
        "description": "Latitude máxima do retângulo visível.",
        "type": "number"
      },
      {
        "name": "max_lng",
        "in": "query",
        "required": false,
        "description": "Longitude máxima do retângulo visível.",
        "type": "number"
      },
      {
        "name": "zoom",
        "in": "query",
        "required": false,
        "description": "Nível de zoom Leaflet/MapLibre entre 0 e 22. Quando limit não é informado, ajusta o tamanho padrão da página: 20 (zoom 0–8), 50 (9–13) ou 100 (14–22).",
        "type": "integer"
      }
    ]
  },
  {
    "operationId": "mapa_verificar",
    "namespace": "mapa",
    "method": "verificar",
    "path": "/api/mapa/verificar",
    "httpMethod": "GET",
    "command": "mapa verify",
    "summary": "verificar",
    "description": "Retorna mapas quando tipo=mapas (catálogo sem paginação); nos demais casos retorna pontos filtrados e paginados por page/limit. total representa o total filtrado e quantidade o tamanho da página.",
    "parameters": [
      {
        "name": "tipo",
        "in": "query",
        "required": false,
        "description": "",
        "type": "string"
      },
      {
        "name": "criador",
        "in": "query",
        "required": false,
        "description": "",
        "type": "string"
      },
      {
        "name": "verificado",
        "in": "query",
        "required": false,
        "description": "",
        "type": "string"
      },
      {
        "name": "page",
        "in": "query",
        "required": false,
        "description": "Página da listagem (base 1). Padrão 1; ignorado em consultas individuais.",
        "type": "integer"
      },
      {
        "name": "limit",
        "in": "query",
        "required": false,
        "description": "Itens por página. Padrão 20; máximo 100.",
        "type": "integer"
      }
    ]
  },
  {
    "operationId": "novidades_pesquisar",
    "namespace": "novidades",
    "method": "pesquisar",
    "path": "/api/novidades/pesquisar",
    "httpMethod": "GET",
    "command": "novidades search",
    "summary": "pesquisar",
    "description": "Pesquisa novidades.",
    "parameters": [
      {
        "name": "q",
        "in": "query",
        "required": false,
        "description": "Termo opcional de pesquisa. O endpoint aceita até 200 caracteres; valores maiores retornam HTTP 422.",
        "type": "string"
      },
      {
        "name": "page",
        "in": "query",
        "required": false,
        "description": "Número da página (base 1). Padrão: 1.",
        "type": "integer"
      },
      {
        "name": "limit",
        "in": "query",
        "required": false,
        "description": "Quantidade máxima de registros por página. Padrão: 20; máximo: 100.",
        "type": "integer"
      }
    ]
  },
  {
    "operationId": "novidades_verificar",
    "namespace": "novidades",
    "method": "verificar",
    "path": "/api/novidades/verificar",
    "httpMethod": "GET",
    "command": "novidades verify",
    "summary": "verificar",
    "description": "funcao=tudo retorna novidades paginadas; funcao=uma com id positivo retorna um registro. Parâmetros inválidos retornam HTTP 400 e registro inexistente HTTP 404.",
    "parameters": [
      {
        "name": "funcao",
        "in": "query",
        "required": false,
        "description": "",
        "type": "string",
        "enum": [
          "tudo",
          "uma"
        ],
        "default": "tudo"
      },
      {
        "name": "id",
        "in": "query",
        "required": false,
        "description": "",
        "type": "integer"
      },
      {
        "name": "page",
        "in": "query",
        "required": false,
        "description": "Página da listagem (base 1). Padrão 1; ignorado em consultas individuais.",
        "type": "integer"
      },
      {
        "name": "limit",
        "in": "query",
        "required": false,
        "description": "Itens por página. Padrão 20; máximo 100.",
        "type": "integer"
      }
    ]
  },
  {
    "operationId": "paginas_pesquisar",
    "namespace": "paginas",
    "method": "pesquisar",
    "path": "/api/paginas/pesquisar",
    "httpMethod": "GET",
    "command": "paginas search",
    "summary": "pesquisar",
    "description": "Pesquisa páginas por título ou slug. q é obrigatório e não pode ser vazio. page e limit controlam a paginação.",
    "parameters": [
      {
        "name": "q",
        "in": "query",
        "required": false,
        "description": "",
        "type": "string"
      },
      {
        "name": "page",
        "in": "query",
        "required": false,
        "description": "Número da página (base 1). Padrão: 1.",
        "type": "integer"
      },
      {
        "name": "limit",
        "in": "query",
        "required": false,
        "description": "Quantidade máxima de registros por página. Padrão: 20; máximo: 100.",
        "type": "integer"
      }
    ]
  },
  {
    "operationId": "paginas_verificar",
    "namespace": "paginas",
    "method": "verificar",
    "path": "/api/paginas/verificar",
    "httpMethod": "GET",
    "command": "paginas verify",
    "summary": "verificar",
    "description": "Consulta uma página pública.",
    "parameters": [
      {
        "name": "id",
        "in": "query",
        "required": false,
        "description": "",
        "type": "integer"
      }
    ]
  },
  {
    "operationId": "redicionador_verificar",
    "namespace": "redicionador",
    "method": "verificar",
    "path": "/api/redicionador/verificar",
    "httpMethod": "GET",
    "command": "redicionador verify",
    "summary": "verificar",
    "description": "Verifica se um slug existe e se está autorizado para o host original encaminhado pelo site.",
    "parameters": [
      {
        "name": "url",
        "in": "query",
        "required": true,
        "description": "Slug do redirecionamento (identificador cadastrado), não uma URL completa.",
        "type": "string"
      },
      {
        "name": "host",
        "in": "query",
        "required": false,
        "description": "Host original da página que iniciou o redirecionamento. Só é validado quando o slug existe: nesse caso é obrigatório e deve ser um host centralmacatuba.qzz.io ou centralmacatuba.dpdns.org (400 invalid_host se ausente ou inválido), mesmo quando o redirecionamento é allowed_all. Se o slug não existir, a resposta é exists=false sem validar o host.",
        "type": "string"
      }
    ]
  },
  {
    "operationId": "servicos_verificar",
    "namespace": "servicos",
    "method": "verificar",
    "path": "/api/servicos/verificar",
    "httpMethod": "GET",
    "command": "servicos verify",
    "summary": "verificar",
    "description": "Lista, consulta ou pesquisa serviços, conforme funcao. Listagens de tudo/pesquisar são paginadas; funcao=uma retorna um registro. Os filtros inválidos retornam códigos HTTP apropriados.",
    "parameters": [
      {
        "name": "funcao",
        "in": "query",
        "required": false,
        "description": "",
        "type": "string",
        "enum": [
          "tudo",
          "uma",
          "pesquisar"
        ],
        "default": "tudo"
      },
      {
        "name": "id",
        "in": "query",
        "required": false,
        "description": "",
        "type": "integer"
      },
      {
        "name": "nome",
        "in": "query",
        "required": false,
        "description": "",
        "type": "string"
      },
      {
        "name": "termo",
        "in": "query",
        "required": false,
        "description": "",
        "type": "string"
      },
      {
        "name": "page",
        "in": "query",
        "required": false,
        "description": "Página da listagem (base 1). Padrão 1; ignorado em consultas individuais.",
        "type": "integer"
      },
      {
        "name": "limit",
        "in": "query",
        "required": false,
        "description": "Itens por página. Padrão 20; máximo 100.",
        "type": "integer"
      }
    ]
  },
  {
    "operationId": "servicos_cursos_pesquisar",
    "namespace": "servicos.cursos",
    "method": "pesquisar",
    "path": "/api/servicos/cursos/pesquisar",
    "httpMethod": "GET",
    "command": "servicos cursos search",
    "summary": "cursos / pesquisar",
    "description": "Pesquisa cursos.",
    "parameters": [
      {
        "name": "q",
        "in": "query",
        "required": false,
        "description": "",
        "type": "string"
      },
      {
        "name": "categoria",
        "in": "query",
        "required": false,
        "description": "",
        "type": "string"
      },
      {
        "name": "nivel",
        "in": "query",
        "required": false,
        "description": "",
        "type": "string"
      },
      {
        "name": "campo",
        "in": "query",
        "required": false,
        "description": "",
        "type": "string",
        "enum": [
          "titulo",
          "descricao",
          "conteudo",
          "todos"
        ],
        "default": "todos"
      },
      {
        "name": "page",
        "in": "query",
        "required": false,
        "description": "Número da página (base 1). Padrão: 1.",
        "type": "integer"
      },
      {
        "name": "limit",
        "in": "query",
        "required": false,
        "description": "Quantidade máxima de registros por página. Padrão: 20; máximo: 100.",
        "type": "integer"
      }
    ]
  },
  {
    "operationId": "servicos_cursos_verificar",
    "namespace": "servicos.cursos",
    "method": "verificar",
    "path": "/api/servicos/cursos/verificar",
    "httpMethod": "GET",
    "command": "servicos cursos verify",
    "summary": "cursos / verificar",
    "description": "Consulta cursos.",
    "parameters": [
      {
        "name": "categoria",
        "in": "query",
        "required": false,
        "description": "",
        "type": "string"
      },
      {
        "name": "slug",
        "in": "query",
        "required": false,
        "description": "",
        "type": "string"
      }
    ]
  },
  {
    "operationId": "servicos_docs_pesquisar",
    "namespace": "servicos.docs",
    "method": "pesquisar",
    "path": "/api/servicos/docs/pesquisar",
    "httpMethod": "GET",
    "command": "servicos docs search",
    "summary": "docs / pesquisar",
    "description": "Pesquisa documentos.",
    "parameters": [
      {
        "name": "categoria",
        "in": "query",
        "required": false,
        "description": "",
        "type": "string"
      },
      {
        "name": "q",
        "in": "query",
        "required": false,
        "description": "",
        "type": "string"
      },
      {
        "name": "campo",
        "in": "query",
        "required": false,
        "description": "",
        "type": "string",
        "enum": [
          "nome",
          "descricao",
          "conteudo",
          "data_criacao",
          "data_atualizacao",
          "todos"
        ],
        "default": "todos"
      },
      {
        "name": "page",
        "in": "query",
        "required": false,
        "description": "Número da página (base 1). Padrão: 1.",
        "type": "integer"
      },
      {
        "name": "limit",
        "in": "query",
        "required": false,
        "description": "Quantidade máxima de registros por página. Padrão: 20; máximo: 100.",
        "type": "integer"
      }
    ]
  },
  {
    "operationId": "servicos_docs_verificar",
    "namespace": "servicos.docs",
    "method": "verificar",
    "path": "/api/servicos/docs/verificar",
    "httpMethod": "GET",
    "command": "servicos docs verify",
    "summary": "docs / verificar",
    "description": "Consulta documento por slug.",
    "parameters": [
      {
        "name": "slug",
        "in": "query",
        "required": true,
        "description": "",
        "type": "string"
      }
    ]
  },
  {
    "operationId": "servicos_jogos_pesquisar",
    "namespace": "servicos.jogos",
    "method": "pesquisar",
    "path": "/api/servicos/jogos/pesquisar",
    "httpMethod": "GET",
    "command": "servicos jogos search",
    "summary": "jogos / pesquisar",
    "description": "Pesquisa jogos.",
    "parameters": [
      {
        "name": "q",
        "in": "query",
        "required": false,
        "description": "",
        "type": "string"
      },
      {
        "name": "campo",
        "in": "query",
        "required": false,
        "description": "",
        "type": "string",
        "enum": [
          "tudo",
          "titulo",
          "slug",
          "descricao_curta",
          "descricao_longa"
        ],
        "default": "tudo"
      },
      {
        "name": "page",
        "in": "query",
        "required": false,
        "description": "Número da página (base 1). Padrão: 1.",
        "type": "integer"
      },
      {
        "name": "limit",
        "in": "query",
        "required": false,
        "description": "Quantidade máxima de registros por página. Padrão: 20; máximo: 100.",
        "type": "integer"
      }
    ]
  },
  {
    "operationId": "servicos_jogos_verificar",
    "namespace": "servicos.jogos",
    "method": "verificar",
    "path": "/api/servicos/jogos/verificar",
    "httpMethod": "GET",
    "command": "servicos jogos verify",
    "summary": "jogos / verificar",
    "description": "Consulta jogo por id, nome ou slug.",
    "parameters": [
      {
        "name": "id",
        "in": "query",
        "required": false,
        "description": "",
        "type": "integer"
      },
      {
        "name": "nome",
        "in": "query",
        "required": false,
        "description": "",
        "type": "string"
      },
      {
        "name": "slug",
        "in": "query",
        "required": false,
        "description": "",
        "type": "string"
      }
    ]
  },
  {
    "operationId": "servicos_streaming_pesquisar",
    "namespace": "servicos.streaming",
    "method": "pesquisar",
    "path": "/api/servicos/streaming/pesquisar",
    "httpMethod": "GET",
    "command": "servicos streaming search",
    "summary": "streaming / pesquisar",
    "description": "tipo é obrigatório. filtro seleciona um campo de pesquisa conforme o tipo: radio e podcast aceitam nome, descricao_curta, descricao_longa e tipo; tv aceita nome, descricao_curta, descricao_longa, categoria e qualidade; vod aceita nome, descricao_curta, descricao_longa, categoria e classificacao; camera aceita nome, descricao_longa e tipo_stream. filtro=tudo (padrão) ou um valor não disponível para o tipo informado pesquisa em todos os campos daquele tipo.",
    "parameters": [
      {
        "name": "tipo",
        "in": "query",
        "required": true,
        "description": "",
        "type": "string",
        "enum": [
          "radio",
          "tv",
          "vod",
          "camera",
          "podcast"
        ]
      },
      {
        "name": "p",
        "in": "query",
        "required": false,
        "description": "",
        "type": "string"
      },
      {
        "name": "filtro",
        "in": "query",
        "required": false,
        "description": "Campo usado na pesquisa. Os valores válidos dependem do parâmetro tipo: radio e podcast aceitam nome, descricao_curta, descricao_longa e tipo; tv aceita nome, descricao_curta, descricao_longa, categoria e qualidade; vod aceita nome, descricao_curta, descricao_longa, categoria e classificacao; camera aceita nome, descricao_longa e tipo_stream. O valor tudo (padrão) pesquisa em todos os campos disponíveis para o tipo selecionado.",
        "type": "string",
        "enum": [
          "nome",
          "descricao_curta",
          "descricao_longa",
          "tipo",
          "categoria",
          "qualidade",
          "classificacao",
          "tipo_stream",
          "tudo"
        ],
        "default": "tudo"
      },
      {
        "name": "page",
        "in": "query",
        "required": false,
        "description": "Número da página (base 1). Padrão: 1.",
        "type": "integer"
      },
      {
        "name": "limit",
        "in": "query",
        "required": false,
        "description": "Quantidade máxima de registros por página. Padrão: 20; máximo: 100.",
        "type": "integer"
      }
    ]
  },
  {
    "operationId": "servicos_streaming_verificar",
    "namespace": "servicos.streaming",
    "method": "verificar",
    "path": "/api/servicos/streaming/verificar",
    "httpMethod": "GET",
    "command": "servicos streaming verify",
    "summary": "streaming / verificar",
    "description": "Lista itens ativos paginados ou consulta um item por ID. Tipos suportados: radio, tv, vod, camera e podcast.",
    "parameters": [
      {
        "name": "tipo",
        "in": "query",
        "required": true,
        "description": "",
        "type": "string",
        "enum": [
          "radio",
          "tv",
          "vod",
          "camera",
          "podcast"
        ]
      },
      {
        "name": "funcao",
        "in": "query",
        "required": false,
        "description": "",
        "type": "string",
        "enum": [
          "tudo",
          "uma"
        ],
        "default": "tudo"
      },
      {
        "name": "id",
        "in": "query",
        "required": false,
        "description": "",
        "type": "integer"
      },
      {
        "name": "page",
        "in": "query",
        "required": false,
        "description": "Página da listagem (base 1). Padrão 1; ignorado em consultas individuais.",
        "type": "integer"
      },
      {
        "name": "limit",
        "in": "query",
        "required": false,
        "description": "Itens por página. Padrão 20; máximo 100.",
        "type": "integer"
      }
    ]
  },
  {
    "operationId": "servicos_streaming_live_verificar",
    "namespace": "servicos.streaming.live",
    "method": "verificar",
    "path": "/api/servicos/streaming/live/verificar",
    "httpMethod": "GET",
    "command": "servicos streaming live verify",
    "summary": "streaming / live / verificar",
    "description": "Consulta informações do streaming ao vivo.",
    "parameters": []
  },
  {
    "operationId": "sos_listar_alertas",
    "namespace": "sos",
    "method": "listarAlertas",
    "path": "/api/sos/listar_alertas",
    "httpMethod": "GET",
    "command": "sos list-alerts",
    "summary": "listar_alertas",
    "description": "Lista alertas SOS.",
    "parameters": [
      {
        "name": "X-CM-SOS-PERMISSION",
        "in": "header",
        "required": false,
        "description": "Indica a preferência de notificação SOS do cliente. Envie exatamente `granted` para que `notificacaoAceita` seja true; valores ausentes ou diferentes resultam em false.",
        "type": "string",
        "enum": [
          "granted"
        ]
      },
      {
        "name": "page",
        "in": "query",
        "required": false,
        "description": "Número da página (base 1). Padrão: 1.",
        "type": "integer"
      },
      {
        "name": "limit",
        "in": "query",
        "required": false,
        "description": "Quantidade máxima de registros por página. Padrão: 20; máximo: 100.",
        "type": "integer"
      }
    ]
  },
  {
    "operationId": "tempo_verificar",
    "namespace": "tempo",
    "method": "verificar",
    "path": "/api/tempo/verificar",
    "httpMethod": "GET",
    "command": "tempo verify",
    "summary": "verificar",
    "description": "Consulta dados meteorológicos com filtros opcionais source, start e end. A listagem usa paginação por page/limit; total representa o total filtrado e quantidade o tamanho da página. Datas aceitam YYYY-MM-DD ou YYYY-MM-DD HH:MM:SS.",
    "parameters": [
      {
        "name": "source",
        "in": "query",
        "required": false,
        "description": "Filtra os registros pela origem (source) armazenada no banco. Prefira o alias `provedor`; se ambos forem informados, precisam concordar.",
        "type": "string"
      },
      {
        "name": "provedor",
        "in": "query",
        "required": false,
        "description": "Alias amigável de `source`: filtra pelo provedor meteorológico (openweathermap, weatherapi, visualcrossing, tomorrowio, meteostat ou inmet). `todos` significa sem filtro de provedor. A caixa não é significativa (`provedor=INMET` e `source=inmet` concordam). Valor fora da lista, ou combinação conflitante com `source`, retorna HTTP 400.",
        "type": "string",
        "enum": [
          "openweathermap",
          "weatherapi",
          "visualcrossing",
          "tomorrowio",
          "meteostat",
          "inmet",
          "todos"
        ]
      },
      {
        "name": "start",
        "in": "query",
        "required": false,
        "description": "Data/hora inclusiva no formato YYYY-MM-DD ou YYYY-MM-DD HH:MM:SS.",
        "type": "string"
      },
      {
        "name": "end",
        "in": "query",
        "required": false,
        "description": "Data/hora inclusiva no formato YYYY-MM-DD ou YYYY-MM-DD HH:MM:SS.",
        "type": "string"
      },
      {
        "name": "page",
        "in": "query",
        "required": false,
        "description": "Página da listagem (base 1). Padrão 1; ignorado em consultas individuais.",
        "type": "integer"
      },
      {
        "name": "limit",
        "in": "query",
        "required": false,
        "description": "Itens por página. Padrão 20; máximo 100.",
        "type": "integer"
      }
    ]
  },
  {
    "operationId": "api_publica_health",
    "namespace": "health",
    "method": "verificar",
    "path": "/",
    "httpMethod": "GET",
    "command": "health verify",
    "summary": "Health check",
    "description": "Verifica se o gateway da API pública está respondendo. Esta rota é servida diretamente pelo gateway e não encaminha a requisição ao endpoint privado.",
    "parameters": []
  },
  {
    "operationId": "servicos_pesquisar",
    "namespace": "servicos",
    "method": "pesquisar",
    "path": "/api/servicos/pesquisar",
    "httpMethod": "GET",
    "command": "servicos search",
    "summary": "Pesquisar serviços do catálogo",
    "description": "Lista e pesquisa o catálogo público de serviços. page começa em 1 e limit aceita de 1 a 100 (padrão 20).",
    "parameters": [
      {
        "name": "q",
        "in": "query",
        "required": false,
        "description": "Termo opcional de pesquisa.",
        "type": "string"
      },
      {
        "name": "campo",
        "in": "query",
        "required": false,
        "description": "Campo de pesquisa; padrão tudo.",
        "type": "string",
        "enum": [
          "tudo",
          "nome",
          "titulo",
          "descricao_curta",
          "descricao_longa"
        ],
        "default": "tudo"
      },
      {
        "name": "page",
        "in": "query",
        "required": false,
        "description": "",
        "type": "integer"
      },
      {
        "name": "limit",
        "in": "query",
        "required": false,
        "description": "",
        "type": "integer"
      }
    ]
  }
] as const satisfies readonly ApiOperation[];
