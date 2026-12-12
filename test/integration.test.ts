import type { Server } from "node:http";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { AssessmentSession } from "@taleemsquare/assessment";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/server.js";
import { WIDGET_MIME, WIDGET_URI } from "../src/mcp.js";
import { blueprintFor, parseCheckId, questionFromToken } from "../src/lib/engine.js";
import { assertLinkOk, collectLinks } from "./helpers.js";

let server: Server;
let base: string;
let client: Client;

beforeAll(async () => {
  server = createServer(createApp({ port: 0, baseUrl: "http://127.0.0.1:0", appsChallenge: "challenge-token", widgetDomain: "", rateLimitPerMin: 100000 }));
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  client = new Client({ name: "test", version: "1" });
  await client.connect(new StreamableHTTPClientTransport(new URL(`${base}/mcp`)));
});
afterAll(async () => {
  await client.close();
  await new Promise((r) => server.close(r));
});

const call = async (name: string, args: Record<string, unknown>) => {
  const r = await client.callTool({ name, arguments: args });
  return r as { isError?: boolean; content: Array<{ type: string; text: string }>; structuredContent?: any };
};
const post = async (path: string, body: unknown) => {
  const res = await fetch(base + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return { status: res.status, json: (await res.json()) as any };
};
function right(checkId: string): string[] {
  const spec = parseCheckId(checkId);
  const s = new AssessmentSession(blueprintFor(spec), spec.seed);
  const out: string[] = [];
  for (let q = s.current(); q; q = s.current()) {
    out.push(q.answer);
    s.skip();
  }
  return out;
}

describe("MCP over Streamable HTTP", () => {
  it("lists 7 tools with explicit annotations, descriptions and widget metadata", async () => {
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(["check_answer", "check_skills_answers", "find_skills_check", "make_worksheet", "practice_questions", "solve_step_by_step", "tutoring_options"]);
    for (const t of tools) {
      expect(t.description!.length).toBeGreaterThan(40);
      expect(t.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false, openWorldHint: false });
      expect(t.annotations!.title).toBeTruthy();
      expect(t.inputSchema.type).toBe("object");
    }
    const withUi = tools.filter((t) => t._meta?.["openai/outputTemplate"]);
    expect(withUi.length).toBe(6);
    for (const t of withUi) {
      expect((t._meta as any).ui.resourceUri).toBe(WIDGET_URI);
      expect(t._meta!["openai/outputTemplate"]).toBe(WIDGET_URI);
      expect(t._meta!["openai/widgetAccessible"]).toBe(true);
    }
    expect(tools.find((t) => t.name === "check_answer")!._meta!["openai/widgetAccessible"]).toBe(true);
  });

  it("serves the widget resource with the MCP Apps mime type, a strict CSP and no external requests", async () => {
    const { resources } = await client.listResources();
    expect(resources.map((r) => r.uri)).toContain(WIDGET_URI);
    const r = await client.readResource({ uri: WIDGET_URI });
    const c = r.contents[0] as any;
    expect(c.mimeType).toBe(WIDGET_MIME);
    expect(c._meta.ui.csp).toEqual({ connectDomains: [], resourceDomains: [] });
    expect(c._meta["openai/widgetCSP"]).toEqual({ connect_domains: [], resource_domains: [] });
    expect(c.text).toContain("openExternal");
    expect(c.text).toContain("ui/open-link");
    expect(c.text).not.toMatch(/src=["']https?:|href=["']https?:|@import|fetch\(|XMLHttpRequest|eval\(|innerHTML/);
  });

  it("find_skills_check -> check_skills_answers (full parent flow)", async () => {
    const c = await call("find_skills_check", { grade: 4, subject: "math", country: "US", topic: "fractions" });
    expect(c.isError).toBeFalsy();
    const check = c.structuredContent;
    expect(check.kind).toBe("skills_check");
    expect(check.questions.length).toBeGreaterThanOrEqual(6);
    expect(check.questions.length).toBeLessThanOrEqual(10);
    expect(JSON.stringify(check)).not.toMatch(/"answer"|"solution"/);
    const strong = await call("check_skills_answers", { check_id: check.check_id, answers: right(check.check_id) });
    expect(strong.structuredContent.kind).toBe("skills_report");
    expect(strong.structuredContent.score.percent).toBe(100);
    expect(strong.structuredContent.tutoring.booking).toBeNull();
    const weak = await call("check_skills_answers", { check_id: check.check_id, answers: right(check.check_id).map(() => "-77") });
    expect(weak.structuredContent.tutoring.fits).toBe(true);
    for (const l of collectLinks(weak.structuredContent)) assertLinkOk(l, "chatgpt_app");
    expect(weak.content[0]!.text).toMatch(/practice/i);
  });

  it("practice_questions -> check_answer", async () => {
    const p = await call("practice_questions", { topic: "multiplication", level: "easy", count: 5 });
    expect(p.structuredContent.questions.length).toBe(5);
    const q = questionFromToken(p.structuredContent.questions[0].id);
    const good = await call("check_answer", { question_id: p.structuredContent.questions[0].id, answer: q.answer });
    expect(good.structuredContent.correct).toBe(true);
    const bad = await call("check_answer", { question_id: p.structuredContent.questions[0].id, answer: "nope" });
    expect(bad.structuredContent.correct).toBe(false);
    expect(bad.structuredContent.correct_answer).toBe(q.answer);
    const reading = await call("practice_questions", { topic: "reading comprehension", count: 4, country: "UK" });
    expect(reading.structuredContent.passages.length).toBeGreaterThan(0);
  });

  it("solve_step_by_step", async () => {
    const r = await call("solve_step_by_step", { calculator: "percent_of", inputs: { percent: 20, whole: 150 } });
    expect(r.structuredContent.result).toContain("30");
    expect(r.structuredContent.steps.length).toBeGreaterThan(0);
    const e = await call("solve_step_by_step", { calculator: "simplify_fraction", inputs: { fraction: "x/y" } });
    expect(e.isError).toBe(true);
    expect(e.content[0]!.text).toMatch(/Expected inputs/);
  });

  it("make_worksheet gives working PDF and HTML links", async () => {
    // baseUrl in this test server is a placeholder; rewrite to the live test port
    const w = await call("make_worksheet", { topics: ["fractions"], count: 8, level: "medium", paper: "a4", include_answers: true });
    expect(w.structuredContent.question_count).toBe(8);
    const path = new URL(w.structuredContent.pdf_url).pathname + new URL(w.structuredContent.pdf_url).search;
    const pdf = await fetch(base + path);
    expect(pdf.status).toBe(200);
    expect(pdf.headers.get("content-type")).toBe("application/pdf");
    expect(Buffer.from(await pdf.arrayBuffer()).subarray(0, 5).toString()).toBe("%PDF-");
    const htmlPath = new URL(w.structuredContent.print_url).pathname + new URL(w.structuredContent.print_url).search;
    const html = await fetch(base + htmlPath);
    expect(html.status).toBe(200);
    expect(html.headers.get("content-security-policy")).toContain("default-src 'none'");
    expect(await html.text()).toContain("<html");
  });

  it("tutoring_options", async () => {
    const t = await call("tutoring_options", { concern: "my child finds fractions hard", grade: 5, country: "AU" });
    expect(t.structuredContent.kind).toBe("tutoring_options");
    const links = collectLinks(t.structuredContent);
    expect(links.length).toBe(2);
    links.forEach((l) => assertLinkOk(l, "chatgpt_app"));
    expect(t.content[0]!.text).toMatch(/Only state these facts/);
  });

  it("validates input and reports tool errors cleanly", async () => {
    const bad = await client.callTool({ name: "find_skills_check", arguments: { grade: 99, subject: "art", country: "XX" } }).catch((e) => e);
    const isErr = bad instanceof Error || (bad as any).isError;
    expect(isErr).toBe(true);
    const unknown = await call("practice_questions", { topic: "qqqzzz" });
    expect(unknown.isError).toBe(true);
    const badId = await call("check_skills_answers", { check_id: "bad", answers: [] });
    expect(badId.isError).toBe(true);
  });
});

describe("REST actions for the Custom GPT", () => {
  it("skills check flow uses the chatgpt_gpt source", async () => {
    const c = await post("/api/skills-check", { grade: 3, subject: "english", country: "UK" });
    expect(c.status).toBe(200);
    expect(c.json.passages.length).toBe(1);
    const g = await post("/api/skills-check/answers", { check_id: c.json.check_id, answers: right(c.json.check_id).map(() => "zzz") });
    expect(g.status).toBe(200);
    expect(g.json.tutoring.fits).toBe(true);
    for (const l of collectLinks(g.json)) assertLinkOk(l, "chatgpt_gpt");
    const ok = await post("/api/skills-check/answers", { check_id: c.json.check_id, answers: right(c.json.check_id) });
    expect(ok.json.score.percent).toBe(100);
  });
  it("practice, check, solve, worksheet, tutoring, calculators", async () => {
    const p = await post("/api/practice", { topic: "fractions", count: 3 });
    expect(p.json.questions.length).toBe(3);
    const q = questionFromToken(p.json.questions[0].id);
    expect((await post("/api/practice/check", { question_id: p.json.questions[0].id, answer: q.answer })).json.correct).toBe(true);
    expect((await post("/api/solve", { calculator: "area", inputs: { shape: "circle", radius: 3 } })).json.result).toMatch(/28\.27|9π|28\.3/);
    const w = await post("/api/worksheet", { topics: ["phonics"], count: 6, paper: "letter" });
    expect(w.json.question_count).toBe(6);
    const f = await fetch(base + new URL(w.json.pdf_url).pathname + new URL(w.json.pdf_url).search);
    expect(f.status).toBe(200);
    const t = await post("/api/tutoring-options", { concern: "reading", grade: 2, country: "US" });
    collectLinks(t.json).forEach((l) => assertLinkOk(l, "chatgpt_gpt"));
    const calc = await (await fetch(base + "/api/calculators")).json();
    expect((calc as any).calculators.length).toBe(31);
  });
  it("rejects bad input with 400 and a readable message, not a stack trace", async () => {
    const r = await post("/api/skills-check", { grade: "x", subject: "math", country: "US" });
    expect(r.status).toBe(400);
    expect(r.json.error).toMatch(/Invalid input/);
    expect((await post("/api/practice", { topic: "qqqzzz" })).status).toBe(400);
    expect((await post("/api/skills-check", { grade: 3, subject: "math", country: "US", extra: 1 })).status).toBe(400);
    const nonJson = await fetch(base + "/api/practice", { method: "POST", body: "{nope", headers: { "content-type": "application/json" } });
    expect(nonJson.status).toBe(400);
    const big = await fetch(base + "/api/practice", { method: "POST", body: "x".repeat(70_000) });
    expect(big.status).toBe(413);
    expect((await fetch(base + "/api/nope")).status).toBe(404);
    expect((await fetch(base + "/api/practice")).status).toBe(405);
    expect((await fetch(base + "/files/worksheet/bad.pdf")).status).toBe(400);
  });
});

describe("site pages and CORS", () => {
  it("serves healthz, privacy, terms, logo and the domain challenge", async () => {
    expect(await (await fetch(base + "/healthz")).json()).toEqual({ ok: true });
    const priv = await (await fetch(base + "/privacy")).text();
    expect(priv).toMatch(/No accounts/);
    expect(priv).toMatch(/do not (ask for, )?collect or store/);
    expect(priv).toMatch(/Retention/);
    expect(priv).toMatch(/Server logs/);
    expect((await fetch(base + "/terms")).status).toBe(200);
    const logo = await fetch(base + "/logo.png");
    expect(logo.headers.get("content-type")).toBe("image/png");
    expect(await (await fetch(base + "/.well-known/openai-apps-challenge")).text()).toBe("challenge-token");
  });
  it("answers CORS preflight for ChatGPT", async () => {
    const r = await fetch(base + "/mcp", { method: "OPTIONS", headers: { origin: "https://chatgpt.com", "access-control-request-method": "POST", "access-control-request-headers": "content-type, mcp-protocol-version" } });
    expect(r.status).toBe(204);
    expect(r.headers.get("access-control-allow-origin")).toBe("*");
    expect(r.headers.get("access-control-allow-headers")).toMatch(/mcp-protocol-version/);
    expect((await fetch(base + "/mcp")).status).toBe(405);
  });
});

describe("rate limiting", () => {
  it("returns 429 beyond the configured rate", async () => {
    const s2 = createServer(createApp({ port: 0, baseUrl: "http://x", appsChallenge: "", widgetDomain: "", rateLimitPerMin: 3 }));
    await new Promise<void>((r) => s2.listen(0, "127.0.0.1", r));
    const b = `http://127.0.0.1:${(s2.address() as AddressInfo).port}`;
    const codes: number[] = [];
    for (let i = 0; i < 5; i++) codes.push((await fetch(b + "/api/calculators")).status);
    expect(codes).toEqual([200, 200, 200, 429, 429]);
    expect((await fetch(b + "/healthz")).status).toBe(200);
    await new Promise((r) => s2.close(r));
  });
});
