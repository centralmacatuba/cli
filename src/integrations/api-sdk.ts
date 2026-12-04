import { CliError } from "../core/errors.js";

const SDK_PACKAGE = "@centralmacatuba/api";

export interface ApiSdkClient {
  health: { verificar(): Promise<unknown> };
  servicos: {
    verificar(query?: Record<string, string | number | boolean>): Promise<unknown>;
    pesquisar(query?: Record<string, string | number | boolean>): Promise<unknown>;
  };
  jornal: {
    pesquisar(query: Record<string, string | number | boolean>): Promise<unknown>;
  };
  mapa: {
    pesquisar(query: Record<string, string | number | boolean>): Promise<unknown>;
  };
  tempo: {
    verificar(query?: Record<string, string | number | boolean>): Promise<unknown>;
  };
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
  } catch (cause) {
    throw new CliError(
      "The public API SDK is not installed. Install @centralmacatuba/api alongside the CLI after its npm release is available.",
      2,
    );
  }

  return new sdk.CentralMacatubaSDK(baseUrl ? { baseUrl } : {});
}
