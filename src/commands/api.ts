import { readConfig } from "../core/config.js";
import { writeOutput } from "../core/output.js";
import { createApiClient } from "../integrations/api-sdk.js";
import { debug } from "../core/logger.js";

async function getClient() {
  const config = await readConfig();
  const baseUrl = config.profiles[config.activeProfile]?.["api.baseUrl"];
  return createApiClient(baseUrl);
}

export async function apiHealth(json = false): Promise<void> {
  debug("Calling public API resource: health");
  const client = await getClient();
  const result = await client.health.verificar();
  writeOutput(result, { json });
}

export async function apiServices(json = false): Promise<void> {
  debug("Calling public API resource: services.verify");
  const client = await getClient();
  const result = await client.servicos.verificar({ funcao: "tudo" });
  writeOutput(result, { json });
}

export async function apiSearchServices(term: string, json = false): Promise<void> {
  debug("Calling public API resource: services.search");
  const client = await getClient();
  const result = await client.servicos.pesquisar({ q: term });
  writeOutput(result, { json });
}

export async function apiSearchJornal(term: string, json = false): Promise<void> {
  debug("Calling public API resource: jornal.search");
  const client = await getClient();
  const result = await client.jornal.pesquisar({ q: term });
  writeOutput(result, { json });
}

export async function apiVerifyTempo(json = false): Promise<void> {
  debug("Calling public API resource: tempo.verify");
  const client = await getClient();
  const result = await client.tempo.verificar();
  writeOutput(result, { json });
}

export async function apiSearchMapa(term: string, json = false): Promise<void> {
  debug("Calling public API resource: mapa.search");
  const client = await getClient();
  const result = await client.mapa.pesquisar({ q: term });
  writeOutput(result, { json });
}
