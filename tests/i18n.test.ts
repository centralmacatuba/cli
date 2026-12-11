import { afterEach, describe, expect, it } from "vitest";
import { getCurrentLanguage, normalizeLanguage, setCurrentLanguage, t, translateText } from "../src/core/i18n.js";
import { sanitizeTerminalText } from "../src/core/output.js";

afterEach(() => setCurrentLanguage("pt-BR"));

describe("CLI localization", () => {
  it("defaults to Brazilian Portuguese", () => {
    expect(getCurrentLanguage()).toBe("pt-BR");
    expect(t("language.current")).toBe("Idioma atual");
  });

  it("supports English and Brazilian Portuguese identifiers", () => {
    expect(normalizeLanguage("pt-BR")).toBe("pt-BR");
    expect(normalizeLanguage("pt")).toBe("pt-BR");
    expect(normalizeLanguage("en")).toBe("en");
    expect(normalizeLanguage("en-US")).toBe("en");
    expect(normalizeLanguage("es")).toBeUndefined();
  });

  it("switches localized messages to English", () => {
    setCurrentLanguage("en");
    expect(t("language.current")).toBe("Current language");
    expect(translateText("Waiting for approval...")).toBe("Waiting for approval...");
  });

  it("escapes terminal control characters in human-readable text", () => {
    expect(sanitizeTerminalText("safe\u001b[31mred\u0007")).toBe("safe\\u001b[31mred\\u0007");
    setCurrentLanguage("en");
    expect(translateText("safe\u001b[31mred")).toBe("safe\\u001b[31mred");
    expect(sanitizeTerminalText("first\nsecond")).toBe("first\nsecond");
    expect(translateText("first\nsecond")).toBe("first\nsecond");
    setCurrentLanguage("pt-BR");
    expect(translateText("Custom CM ID issuers are disabled. Set id.allowCustomIssuer=true in the active profile only if you explicitly trust that issuer."))
      .toContain("Emissores personalizados");
    expect(translateText("CM ID logout is pending. Run id logout again to finish cleanup."))
      .toContain("O logout do CM ID está pendente.");
    expect(translateText("The public API SDK is not installed. Install @centralmacatuba/api in the current project or globally with the same package manager prefix as the CLI."))
      .toContain("O SDK público da API não está instalado.");
  });

  it("translates interactive CM ID messages into Brazilian Portuguese", () => {
    setCurrentLanguage("pt-BR");
    expect(translateText("Waiting for approval...")).toBe("Aguardando aprovação...");
    expect(translateText("Enter code: ABCD-EFGH")).toBe("Digite o código: ABCD-EFGH");
  });
});
