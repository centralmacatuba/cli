import { CliError } from "../core/errors.js";

const SDK_PACKAGE = "@centralmacatuba/api";

export async function createApiClient(baseUrl?: string): Promise<object> {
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

  const Constructor = (loaded as { CentralMacatubaSDK: new (options?: { baseUrl?: string; timeoutMs?: number }) => object }).CentralMacatubaSDK;
  return new Constructor({ ...(baseUrl ? { baseUrl } : {}), timeoutMs: 60_000 });
}
