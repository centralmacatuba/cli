import { CliError } from "../core/errors.js";

const SDK_PACKAGE = "@centralmacatuba/api";

export type ApiQuery = Record<string, string | number | boolean>;
export type ApiMethod = (query?: ApiQuery, options?: { headers?: Record<string, string> }) => Promise<unknown>;

export interface ApiSdkClient {
  [namespace: string]: any;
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
  let sdk: ApiSdkModule;
  try {
    const loaded: unknown = await import(SDK_PACKAGE);
    if (!loaded || typeof loaded !== "object" || !("CentralMacatubaSDK" in loaded)) {
      throw new Error("The package does not export CentralMacatubaSDK.");
    }
    sdk = loaded as ApiSdkModule;
  } catch {
    throw new CliError(
      "The public API SDK is not installed. Install @centralmacatuba/api alongside the CLI after its npm release is available.",
      2,
    );
  }

  return new sdk.CentralMacatubaSDK(baseUrl ? { baseUrl } : {});
}
