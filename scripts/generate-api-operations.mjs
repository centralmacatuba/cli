import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const outputPath = fileURLToPath(new URL("../src/generated/api-operations.ts", import.meta.url));
const sources = [
  process.env.CM_API_OPENAPI_URL,
  "https://raw.githubusercontent.com/centralmacatuba/api-sdk/principal/openapi/openapi.json",
].filter(Boolean);

async function loadSpec() {
  const failures = [];
  for (const source of sources) {
    try {
      const response = await fetch(source, {
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) {
        failures.push(`${source}: HTTP ${response.status}`);
        continue;
      }
      const spec = await response.json();
      if (!spec || typeof spec !== "object" || typeof spec.openapi !== "string" ||
          typeof spec.info?.version !== "string" || !spec.paths || typeof spec.paths !== "object") {
        throw new Error("Invalid OpenAPI document structure.");
      }
      return { spec, source };
    } catch (error) {
      failures.push(`${source}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  throw new Error(`Unable to load the SDK OpenAPI contract. ${failures.join("; ")}`);
}

const { spec, source } = await loadSpec();
const actionAliases = {
  verificar: "verify",
  pesquisar: "search",
  gerar: "generate",
  listar_alertas: "list-alerts",
};
const toCamelCase = (value) => value.replace(/_([a-z0-9])/g, (_match, char) => char.toUpperCase());
const toKebabCase = (value) => value.replace(/_/g, "-");

function mapOperation(path, operation, httpMethod) {
  if (!operation.operationId || typeof operation.operationId !== "string") {
    throw new Error(`Missing operationId for ${httpMethod.toUpperCase()} ${path}`);
  }

  let namespace;
  let method;
  let command;
  if (path === "/") {
    namespace = "health";
    method = "verificar";
    command = "health verify";
  } else {
    const segments = path.split("/").filter(Boolean);
    if (segments.shift() !== "api" || segments.length < 2) {
      throw new Error(`Unsupported public API path: ${path}`);
    }
    const action = segments.pop();
    namespace = segments.join(".");
    method = toCamelCase(action);
    command = [...segments, actionAliases[action] ?? toKebabCase(action)].join(" ");
  }

  const parameters = (operation.parameters ?? [])
    .filter((parameter) => parameter.in === "query" || parameter.in === "header")
    .map((parameter) => ({
      name: parameter.name,
      in: parameter.in,
      required: parameter.required === true,
      description: parameter.description ?? "",
      type: Array.isArray(parameter.schema?.type)
        ? parameter.schema.type.join("|")
        : parameter.schema?.type ?? "string",
      ...(parameter.schema?.format ? { format: parameter.schema.format } : {}),
      ...(Array.isArray(parameter.schema?.enum) ? { enum: parameter.schema.enum } : {}),
      ...(Array.isArray(parameter.schema?.enum) && parameter.schema?.default !== undefined
        ? { default: parameter.schema.default }
        : {}),
    }));

  return {
    operationId: operation.operationId,
    namespace,
    method,
    path,
    httpMethod: httpMethod.toUpperCase(),
    command,
    summary: operation.summary ?? "",
    description: operation.description ?? "",
    parameters,
  };
}

const operations = [];
for (const [path, pathItem] of Object.entries(spec.paths)) {
  for (const [method, operation] of Object.entries(pathItem)) {
    if (!["get", "head", "options", "parameters", "servers", "summary", "description"].includes(method)) {
      throw new Error(`The SDK CLI adapter only supports GET operations; found ${method.toUpperCase()} ${path}`);
    }
    if (method === "get") operations.push(mapOperation(path, operation, method));
  }
}

if (operations.length === 0) throw new Error("The OpenAPI contract contains no GET operations.");
for (const [field, label] of [["operationId", "operationId"], ["path", "GET path"], ["command", "CLI command"]]) {
  const values = operations.map((operation) => operation[field]);
  if (new Set(values).size !== values.length) throw new Error(`The OpenAPI contract contains duplicate ${label} values.`);
}

const content = `// Generated from @centralmacatuba/api/openapi/openapi.json. Do not edit manually.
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

export const API_OPENAPI_VERSION = ${JSON.stringify(spec.openapi)};
export const API_CONTRACT_VERSION = ${JSON.stringify(spec.info.version)};
export const API_OPENAPI_SOURCE = "@centralmacatuba/api/openapi/openapi.json";

export const API_COMMANDS = ${JSON.stringify(operations, null, 2)} as const satisfies readonly ApiOperation[];
`;

const check = process.argv.includes("--check");
let current = "";
try { current = await readFile(outputPath, "utf8"); } catch (error) {
  if (error.code !== "ENOENT") throw error;
}
if (current === content) {
  console.log(`API command catalog is synchronized with OpenAPI ${spec.info.version} (${operations.length} GET operations).`);
} else if (check) {
  console.error(`API command catalog is stale. Run pnpm api:sync. Source: ${source}`);
  process.exitCode = 1;
} else {
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, content, "utf8");
  console.log(`Generated ${operations.length} API commands from OpenAPI ${spec.info.version}. Source: ${source}`);
}
