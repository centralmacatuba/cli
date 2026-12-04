import { describe, expect, it } from "vitest";
import { API_COMMANDS } from "../src/commands/api.js";

describe("public API CLI coverage", () => {
  it("exposes all 31 SDK public endpoints", () => {
    expect(API_COMMANDS).toHaveLength(31);
    expect(new Set(API_COMMANDS.map((item) => item.path)).size).toBe(31);
  });

  it("covers every namespace exported by the SDK", () => {
    const namespaces = new Set(API_COMMANDS.map((item) => item.namespace.split(".")[0]));
    expect([...namespaces].sort()).toEqual([
      "avisos",
      "calendario",
      "dominios",
      "health",
      "informacoes",
      "jornal",
      "links",
      "mapa",
      "novidades",
      "paginas",
      "redicionador",
      "servicos",
      "sos",
      "tempo",
    ]);
  });

  it("keeps the SDK method names and endpoint paths explicit", () => {
    expect(API_COMMANDS).toContainEqual({
      namespace: "servicos.streaming.live",
      method: "verificar",
      path: "/api/servicos/streaming/live/verificar",
      command: "servicos streaming live verify",
    });
    expect(API_COMMANDS).toContainEqual({
      namespace: "sos",
      method: "listarAlertas",
      path: "/api/sos/listar_alertas",
      command: "sos list-alerts",
    });
  });
});
