import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { REST_ROUTES } from "../src/rest.js";
import { HOME_HTML, PRIVACY_HTML, TERMS_HTML } from "../src/pages.js";
import { WIDGET_HTML } from "../src/widget/html.generated.js";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

describe("Custom GPT package", () => {
  const spec = parse(read("gpt/openapi.yaml"));
  it("openapi matches the REST routes exactly", () => {
    expect(spec.openapi).toMatch(/^3\.1/);
    expect(spec.servers[0].url).toBe("https://apps.taleemsquare.com");
    const got: string[] = [];
    for (const [path, methods] of Object.entries<any>(spec.paths))
      for (const [method, op] of Object.entries<any>(methods)) {
        got.push(`${method.toUpperCase()} ${path} ${op.operationId}`);
        expect(op.description.length, op.operationId).toBeLessThanOrEqual(300);
        expect(op.summary.length).toBeLessThanOrEqual(100);
        expect(op["x-openai-isConsequential"]).toBe(false);
      }
    expect(got.sort()).toEqual(REST_ROUTES.map((r) => `${r.method} ${r.path} ${r.operationId}`).sort());
  });
  it("respects GPT builder limits and mentions only real action names", () => {
    const ins = read("gpt/instructions.md");
    expect(ins.length).toBeLessThan(8000);
    expect(read("gpt/description.txt").trim().length).toBeLessThanOrEqual(300);
    expect(read("gpt/name.txt").trim().length).toBeLessThanOrEqual(50);
    const starters = read("gpt/conversation-starters.txt").trim().split("\n");
    expect(starters.length).toBeLessThanOrEqual(4);
    const ops = new Set(REST_ROUTES.map((r) => r.operationId));
    for (const m of ins.matchAll(/\b(findSkillsCheck|checkSkillsAnswers|practiceQuestions|checkAnswer|solveStepByStep|listCalculators|makeWorksheet|tutoringOptions)\b/g)) expect(ops.has(m[1]!)).toBe(true);
    for (const op of ops) expect(ins).toContain(op);
    expect(read("gpt/privacy-url.txt").trim()).toBe("https://apps.taleemsquare.com/privacy");
  });
  it("instructions only claim the allowed facts and do not state prices", () => {
    const ins = read("gpt/instructions.md");
    expect(ins).not.toMatch(/\$\s?\d|per month|\d+% (off|discount)/i);
    expect(ins).toContain("Book a free 45-minute assessment with a TaleemSquare teacher");
  });
});

describe("copy rules", () => {
  it("no em dashes or en dashes in user-facing copy", () => {
    const files = ["gpt/instructions.md", "gpt/description.txt", "gpt/conversation-starters.txt", ...readdirSync(new URL("../listing", import.meta.url)).map((f) => `listing/${f}`)];
    for (const f of files) expect(read(f), f).not.toMatch(/[—–]/);
    for (const [n, s] of Object.entries({ PRIVACY_HTML, TERMS_HTML, HOME_HTML, WIDGET_HTML })) expect(s, n).not.toMatch(/—/);
  });
  it("widget never contacts another site by itself", () => {
    expect(WIDGET_HTML).not.toMatch(/fetch\(|XMLHttpRequest|WebSocket|<script[^>]+src=|<link[^>]+href=|<img[^>]+src=https?/i);
  });
  it("privacy policy states the required categories", () => {
    for (const w of ["Data categories", "Purpose", "Recipients", "Retention", "Your controls", "Children", "Server logs"]) expect(PRIVACY_HTML).toContain(w);
  });
});
