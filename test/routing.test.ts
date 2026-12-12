import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { bookingLink, tsLink } from "../src/lib/links.js";
import { bookingPath, CONCERNS, isVerified, tutoringPath, VERIFIED_PATHS } from "../src/lib/website-routing.js";
import { assertLinkOk } from "./helpers.js";

const sitemap = new Set(readFileSync(new URL("./sitemap-2026-12-11.txt", import.meta.url), "utf8").split(/\s+/).filter(Boolean));

describe("website routing and links", () => {
  it("every verified path is in the live sitemap snapshot", () => {
    for (const p of VERIFIED_PATHS) expect(sitemap.has(p), p).toBe(true);
  });
  it("every route is verified and never falls back to the homepage", () => {
    for (const c of CONCERNS) for (const country of ["US", "UK", "CA", "AU", "AE"] as const) for (let g = 0; g <= 12; g++) {
      const p = tutoringPath(c.id, g, country);
      expect(isVerified(p)).toBe(true);
      expect(p).not.toBe("/");
    }
    expect(bookingPath("math")).toBe("/free-math-assessment");
    expect(bookingPath("english")).toBe("/online-reading-tutoring");
  });
  it("links carry the right UTMs per surface", () => {
    assertLinkOk(tsLink("/pricing", "app", "x"), "chatgpt_app");
    assertLinkOk(tsLink("/pricing", "gpt", "x"), "chatgpt_gpt");
    assertLinkOk(bookingLink("math", "app", "report").url, "chatgpt_app");
    expect(new URL(bookingLink("english", "gpt", "r").url).pathname).toBe("/online-reading-tutoring");
  });
  it("rejects unverified paths and truncates utm_content to 40", () => {
    expect(() => tsLink("/made-up" as never, "app", "x")).toThrow();
    const u = new URL(tsLink("/faq", "app", "A".repeat(80) + " !"));
    expect(u.searchParams.get("utm_content")!.length).toBe(40);
  });
});
