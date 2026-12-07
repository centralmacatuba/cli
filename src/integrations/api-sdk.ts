import { CliError } from "../core/errors.js";

const SDK_PACKAGE = "@centralmacatuba/api";

export type ApiQuery = Record<string, string | number | boolean>;
export type ApiMethod = (query?: ApiQuery, options?: { headers?: Record<string, string> }) => Promise<unknown>;

export interface ApiSdkClient {
  [namespace: string]: unknown;
  health: { verificar: ApiMethod };
  avisos: { verificar: ApiMethod };
  calendario: { verificar: ApiMethod; gerar: ApiMethod };
  dominios: { verificar: ApiMethod };
  informacoes: { pesquisar: ApiMethod; verificar: ApiMethod };
  jornal: { pesquisar: ApiMethod; verificar: ApiMethod };
  links: { pesquisar: ApiMethod; verificar: ApiMethod };
  mapa: { pesquisar: ApiMethod; verificar: ApiMethod };
  novidades: { pesquisar: ApiMethod; verificar: ApiMethod };
  paginas: { pesquisar: ApiMethod; verificar: ApiMethod };
  redicionador: { verificar: ApiMethod };
  servicos: {
    verificar: ApiMethod;
    pesquisar: ApiMethod;
    cursos: { pesquisar: ApiMethod; verificar: ApiMethod };
    docs: { pesquisar: ApiMethod; verificar: ApiMethod };
    jogos: { pesquisar: ApiMethod; verificar: ApiMethod };
    streaming: {
      pesquisar: ApiMethod;
      verificar: ApiMethod;
      live: { verificar: ApiMethod };
    };
  };
  sos: { listarAlertas: ApiMethod };
  tempo: { verificar: ApiMethod };
}

interface ApiSdkModule {
  CentralMacatubaSDK: new (options?: { baseUrl?: string }) => ApiSdkClient;
}

export async function createApiClient(baseUrl?: string): Promise<ApiSdkClient> {
  let loaded: unknown;
  try {
    loaded = await import(SDK_PACKAGE);
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error
      ? (error as { code?: string }).code
      : undefined;
    const message = error instanceof Error ? error.message : "";
    if (code !== "ERR_MODULE_NOT_FOUND" || !message.includes(SDK_PACKAGE)) throw error;
    throw new CliError(
      "The public API SDK is not installed. Install @centralmacatuba/api alongside the CLI after its npm release is available.",
      2,
    );
  }
  if (!loaded || typeof loaded !== "object" ||
      !("CentralMacatubaSDK" in loaded) ||
      typeof (loaded as Record<string, unknown>).CentralMacatubaSDK !== "function") {
    throw new CliError("The installed public API SDK does not export a valid CentralMacatubaSDK constructor.", 2);
  }
  const sdk = loaded as ApiSdkModule;

  return new sdk.CentralMacatubaSDK(baseUrl ? { baseUrl } : {});
}
