import { describe, expect, it } from "vitest";
import { API_COMMANDS, API_CONTRACT_VERSION, API_OPENAPI_VERSION } from "../src/generated/api-operations.js";
import { hasNextServicePage, parseServicePageMetadata, splitApiParameters } from "../src/commands/api.js";

describe("OpenAPI-generated public API CLI catalog", () => {
  it("contains unique operations, paths, and CLI commands from the published SDK contract", () => {
    expect(API_COMMANDS.length).toBeGreaterThan(0);
    expect(new Set(API_COMMANDS.map((item) => item.operationId)).size).toBe(API_COMMANDS.length);
    expect(new Set(API_COMMANDS.map((item) => item.path)).size).toBe(API_COMMANDS.length);
    expect(new Set(API_COMMANDS.map((item) => item.command)).size).toBe(API_COMMANDS.length);
    expect(API_COMMANDS.every((item) => item.httpMethod === "GET")).toBe(true);
  });

  it("retains contract metadata and all SDK resource namespaces", () => {
    expect(API_OPENAPI_VERSION).toBe("3.1.2");
    expect(API_CONTRACT_VERSION).toBe("1.1.2");
    const namespaces = new Set(API_COMMANDS.map((item) => item.namespace.split(".")[0]));
    expect([...namespaces].sort()).toEqual([
      "avisos", "calendario", "dominios", "health", "informacoes", "jornal", "links",
      "mapa", "novidades", "paginas", "redicionador", "servicos", "sos", "tempo",
    ]);
  });

  it("maps OpenAPI operations to SDK namespaces and stable CLI aliases", () => {
    expect(API_COMMANDS.find((item) => item.operationId === "servicos_streaming_live_verificar")).toMatchObject({
      namespace: "servicos.streaming.live", method: "verificar",
      path: "/api/servicos/streaming/live/verificar", command: "servicos streaming live verify",
    });
    expect(API_COMMANDS.find((item) => item.operationId === "sos_listar_alertas")).toMatchObject({
      namespace: "sos", method: "listarAlertas",
      path: "/api/sos/listar_alertas", command: "sos list-alerts",
    });
  });

  it("validates consistent service pagination metadata across pages", () => {
    const firstPage = new Headers({
      "X-Page": "1", "X-Per-Page": "100", "X-Total-Count": "150",
      "X-Total-Pages": "2", "X-Has-Next-Page": "true",
    });
    const secondPage = new Headers({
      "X-Page": "2", "X-Per-Page": "100", "X-Total-Count": "150",
      "X-Total-Pages": "2", "X-Has-Next-Page": "false",
    });
    expect(parseServicePageMetadata(firstPage, 1, 100)).toMatchObject({ totalCount: 150, totalPages: 2, hasNext: true });
    expect(parseServicePageMetadata(secondPage, 2, 100)).toMatchObject({ totalCount: 150, totalPages: 2, hasNext: false });
    expect(() => parseServicePageMetadata(new Headers({
      "X-Page": "2", "X-Per-Page": "100", "X-Total-Count": "151",
      "X-Total-Pages": "2", "X-Has-Next-Page": "false",
    }), 2, 100)).toThrow(/pagination metadata changed/);
  });

  it("uses pagination response headers and a safe fallback for service exports", () => {
    expect(hasNextServicePage(new Headers({ "X-Has-Next-Page": "true" }), 1, 100)).toBe(true);
    expect(hasNextServicePage(new Headers({ "X-Has-Next-Page": "false" }), 100, 100)).toBe(false);
    expect(hasNextServicePage(new Headers(), 100, 100)).toBe(true);
    expect(hasNextServicePage(new Headers(), 99, 100)).toBe(false);
  });

  it("routes OpenAPI header parameters to SDK request options instead of query strings", () => {
    expect(splitApiParameters("sos", "listarAlertas", {
      limit: 20,
      "X-CM-SOS-PERMISSION": "granted",
    })).toEqual({
      query: { limit: 20 },
      headers: { "X-CM-SOS-PERMISSION": "granted" },
    });
  });

  it("rejects API methods outside the generated operation catalog", () => {
    expect(() => splitApiParameters("constructor", "prototype", {})).toThrow(/not present in the generated OpenAPI catalog/i);
  });

  it("preserves required query and consent-header metadata for command validation", () => {
    expect(API_COMMANDS.find((item) => item.operationId === "jornal_pesquisar")?.parameters)
      .toContainEqual(expect.objectContaining({ name: "q", in: "query", required: true }));
    expect(API_COMMANDS.find((item) => item.operationId === "sos_listar_alertas")?.parameters)
      .toContainEqual(expect.objectContaining({ name: "X-CM-SOS-PERMISSION", in: "header", required: false }));
    expect(API_COMMANDS.find((item) => item.operationId === "redicionador_verificar")?.parameters
      .filter((parameter) => parameter.required).map((parameter) => parameter.name).sort())
      .toEqual(["host", "url"]);
  });
});
