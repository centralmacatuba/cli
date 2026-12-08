import { describe, expect, it } from "vitest";
import { createWikiNextCursor, decodeWikiCursor, wikiHtmlToText } from "../src/commands/wiki.js";
import { forumHtmlToText } from "../src/commands/forum.js";

describe("Wiki and Forum terminal rendering", () => {
  it("preserves line feeds while escaping terminal control sequences", () => {
    expect(wikiHtmlToText("<p>first</p><p>second\u001b[31mred</p>"))
      .toBe("first\nsecond\\u001b[31mred");
    expect(forumHtmlToText("<p>first</p><p>second\u001b[31mred</p>"))
      .toBe("first\nsecond\\u001b[31mred");
  });

  it("does not create a Wiki cursor from a prefix without continuation data", () => {
    expect(createWikiNextCursor(undefined, "Central")).toBeNull();
    expect(createWikiNextCursor({}, "Central")).toBeNull();
  });

  it("retains API continuation data when adding a page prefix", () => {
    const cursor = createWikiNextCursor({ continue: "||", apcontinue: "Next page" }, "Central");
    expect(cursor).toBeTypeOf("string");
    expect(decodeWikiCursor(cursor ?? undefined, "pages")).toEqual({
      continue: "||",
      apcontinue: "Next page",
      prefix: "Central",
    });
  });
});
