import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CM_ID_UNAVAILABLE_MESSAGE,
  DEFAULT_SCOPES,
  discoverOidcMetadata,
} from "../src/auth/oidc.js";
import { setCurrentLanguage, translateText } from "../src/core/i18n.js";

const issuer = "https://id.centralmacatuba.qzz.io";

afterEach(() => {
  vi.unstubAllGlobals();
  setCurrentLanguage("pt-BR");
});

describe("CM ID default scopes", () => {
  it("matches the pinned CLI client contract without the email scope", () => {
    expect(DEFAULT_SCOPES).toBe("openid profile offline_access");
    expect(DEFAULT_SCOPES.split(" ")).not.toContain("email");
  });
});

describe("CM ID discovery issuer validation", () => {
  it.each([
    ["http://id.centralmacatuba.qzz.io", "plain HTTP"],
    ["https://id.centralmacatuba.qzz.io/tenant", "a path"],
    ["https://user:secret@id.centralmacatuba.qzz.io", "credentials"],
  ])("rejects an issuer with %s (%s) before any fetch", async (badIssuer) => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(discoverOidcMetadata(badIssuer)).rejects.toThrow(
      /HTTPS origin without credentials, path, query or fragment/,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("CM ID discovery availability", () => {
  it("reports a clear unavailable message on network failure", async () => {
    vi.stubGlobal("fetch", vi.fn<typeof fetch>(async () => {
      throw new TypeError("fetch failed");
    }));

    await expect(discoverOidcMetadata(issuer)).rejects.toThrow(CM_ID_UNAVAILABLE_MESSAGE);
  });

  it("reports a clear unavailable message on timeout", async () => {
    vi.stubGlobal("fetch", vi.fn<typeof fetch>(async () => {
      throw new DOMException("The operation was aborted due to timeout", "TimeoutError");
    }));

    await expect(discoverOidcMetadata(issuer)).rejects.toThrow(CM_ID_UNAVAILABLE_MESSAGE);
  });

  it.each([404, 502, 503])(
    "reports a clear unavailable message on HTTP %i (not deployed / launch gate)",
    async (status) => {
      vi.stubGlobal("fetch", vi.fn<typeof fetch>(async () => new Response(null, { status })));

      await expect(discoverOidcMetadata(issuer)).rejects.toThrow(CM_ID_UNAVAILABLE_MESSAGE);
    },
  );

  it("keeps other HTTP failures distinct from unavailability", async () => {
    vi.stubGlobal("fetch", vi.fn<typeof fetch>(async () => new Response(null, { status: 400 })));

    await expect(discoverOidcMetadata(issuer)).rejects.toThrow(/discovery failed with HTTP 400/);
  });

  it("translates the unavailable message to Brazilian Portuguese", () => {
    setCurrentLanguage("pt-BR");
    expect(translateText(CM_ID_UNAVAILABLE_MESSAGE)).toBe(
      "O CM ID ainda não está disponível ou está temporariamente indisponível. Tente novamente mais tarde.",
    );
  });
});
