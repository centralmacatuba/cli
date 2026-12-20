import { describe, expect, it } from "vitest";
import { API_COMMANDS } from "../src/generated/api-operations.js";
import { normalizeCalendarQuery } from "../src/commands/api.js";

describe("calendario gerar retorno (api-sdk#22)", () => {
  it("catalogs retorno as enum blob|url with blob default", () => {
    const operation = API_COMMANDS.find((item) => item.operationId === "calendario_gerar");
    expect(operation?.parameters.find((parameter) => parameter.name === "retorno")).toMatchObject({
      in: "query",
      required: false,
      type: "string",
      enum: ["blob", "url"],
      default: "blob",
    });
    expect(operation?.parameters.find((parameter) => parameter.name === "formato")).toMatchObject({
      enum: ["json", "pdf", "png"],
      default: "json",
    });
  });

  it("defaults pdf/png to retorno=blob (binary file)", () => {
    expect(normalizeCalendarQuery({ ano: 2026, formato: "pdf" })).toEqual({
      ano: 2026, formato: "pdf", retorno: "blob",
    });
    expect(normalizeCalendarQuery({ formato: "png", retorno: "blob" })).toEqual({
      formato: "png", retorno: "blob",
    });
  });

  it("keeps retorno=url for pdf/png (JSON with the R2 URL)", () => {
    expect(normalizeCalendarQuery({ ano: 2026, formato: "pdf", retorno: "url" })).toEqual({
      ano: 2026, formato: "pdf", retorno: "url",
    });
    expect(normalizeCalendarQuery({ formato: "png", retorno: "url" })).toEqual({
      formato: "png", retorno: "url",
    });
  });

  it("rejects retorno=url with formato=json instead of letting the API answer 400", () => {
    expect(() => normalizeCalendarQuery({ formato: "json", retorno: "url" })).toThrow(/--return url/);
    expect(() => normalizeCalendarQuery({ retorno: "url" })).toThrow(/--return url/);
  });

  it("drops retorno for formato=json and rejects unknown values", () => {
    expect(normalizeCalendarQuery({ formato: "json", retorno: "blob" })).toEqual({ formato: "json" });
    expect(normalizeCalendarQuery({})).toEqual({ formato: "json" });
    expect(() => normalizeCalendarQuery({ formato: "pdf", retorno: "link" })).toThrow(/--return deve ser blob ou url/);
    expect(() => normalizeCalendarQuery({ formato: "svg" })).toThrow(/--format/);
  });
});
