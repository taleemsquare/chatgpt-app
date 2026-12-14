import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { type Config, loadConfig } from "./config.js";
import { renderWorksheetFile, UserInputError } from "./lib/engine.js";
import { createMcpServer } from "./mcp.js";
import { HOME_HTML, PRIVACY_HTML, TERMS_HTML } from "./pages.js";
import { REST_ROUTES } from "./rest.js";
import { LOGO_PNG } from "./logo.generated.js";

const MAX_BODY = 64 * 1024;
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, DELETE, OPTIONS",
  "access-control-allow-headers": "content-type, accept, authorization, mcp-session-id, mcp-protocol-version, last-event-id",
  "access-control-expose-headers": "mcp-session-id",
  "access-control-max-age": "86400",
};
const SEC = { "x-content-type-options": "nosniff", "referrer-policy": "no-referrer" };

/** Small in-memory per-client limiter. The key is never logged or stored beyond the window. */
class Limiter {
  private hits = new Map<string, { n: number; reset: number }>();
  constructor(private max: number, private windowMs: number) {}
  allow(key: string, now = Date.now()): boolean {
    const h = this.hits.get(key);
    if (!h || h.reset < now) {
      this.hits.set(key, { n: 1, reset: now + this.windowMs });
      if (this.hits.size > 5000) for (const [k, v] of this.hits) if (v.reset < now) this.hits.delete(k);
      return true;
    }
    h.n++;
    return h.n <= this.max;
  }
}

function send(res: ServerResponse, status: number, body: string | Uint8Array, type: string, extra: Record<string, string> = {}) {
  res.writeHead(status, { "content-type": type, ...CORS, ...SEC, ...extra });
  res.end(body);
}
const json = (res: ServerResponse, status: number, data: unknown) => send(res, status, JSON.stringify(data), "application/json; charset=utf-8", { "cache-control": "no-store" });

async function readBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) {
    size += (c as Buffer).length;
    if (size > MAX_BODY) throw Object.assign(new Error("Request too large"), { status: 413 });
    chunks.push(c as Buffer);
  }
  if (size === 0) return undefined;
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw Object.assign(new Error("Body must be valid JSON"), { status: 400 });
  }
}

export function createApp(cfg: Config) {
  const limiter = new Limiter(cfg.rateLimitPerMin, 60_000);
  const log = (o: Record<string, unknown>) => !process.env.VITEST && console.log(JSON.stringify({ t: new Date().toISOString(), ...o }));

  return async (req: IncomingMessage, res: ServerResponse) => {
    const started = Date.now();
    const url = new URL(req.url ?? "/", "http://x");
    const path = url.pathname;
    const method = req.method ?? "GET";
    res.on("finish", () => log({ method, path: path.startsWith("/files/") ? "/files/worksheet" : path, status: res.statusCode, ms: Date.now() - started }));
    try {
      if (method === "OPTIONS") return send(res, 204, "", "text/plain");
      if (path === "/healthz") return json(res, 200, { ok: true });
      if (path === "/" ) return send(res, 200, HOME_HTML, "text/html; charset=utf-8");
      if (path === "/privacy") return send(res, 200, PRIVACY_HTML, "text/html; charset=utf-8", { "cache-control": "public, max-age=3600" });
      if (path === "/terms") return send(res, 200, TERMS_HTML, "text/html; charset=utf-8", { "cache-control": "public, max-age=3600" });
      if (path === "/logo.png") return send(res, 200, LOGO_PNG, "image/png", { "cache-control": "public, max-age=86400" });
      if (path === "/.well-known/openai-apps-challenge" && cfg.appsChallenge) return send(res, 200, cfg.appsChallenge, "text/plain");

      const ip = String(req.headers["x-forwarded-for"] ?? req.socket.remoteAddress ?? "").split(",")[0]!.trim();
      if (path === "/mcp" || path.startsWith("/api/") || path.startsWith("/files/")) {
        if (!limiter.allow(ip)) return json(res, 429, { error: "Too many requests. Please slow down." });
      }

      if (path === "/mcp") {
        if (method !== "POST") return json(res, 405, { jsonrpc: "2.0", error: { code: -32000, message: "Method not allowed. Use POST (stateless Streamable HTTP)." }, id: null });
        const body = await readBody(req);
        // Stateless: a fresh server and transport for every request, nothing is kept between calls.
        const server = createMcpServer(cfg);
        const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
        res.on("close", () => {
          void transport.close();
          void server.close();
        });
        for (const [k, v] of Object.entries({ ...CORS, ...SEC })) res.setHeader(k, v);
        await server.connect(transport);
        await transport.handleRequest(req, res, body);
        return;
      }

      const m = /^\/files\/worksheet\/([^/]+)\.(pdf|html)$/.exec(path);
      if (m && method === "GET") {
        const paper = url.searchParams.get("paper") === "a4" ? "a4" : "letter";
        const answers = url.searchParams.get("answers") === "1";
        const format = m[2] as "pdf" | "html";
        const out = await renderWorksheetFile(decodeURIComponent(m[1]!), format, paper, answers);
        return send(res, 200, out, format === "pdf" ? "application/pdf" : "text/html; charset=utf-8", {
          "cache-control": "private, max-age=300",
          "content-disposition": `${format === "pdf" ? "attachment" : "inline"}; filename="taleemsquare-worksheet.${format}"`,
          ...(format === "html" ? { "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:" } : {}),
        });
      }

      const route = REST_ROUTES.find((r) => r.path === path);
      if (route) {
        if (route.method !== method) return json(res, 405, { error: `Use ${route.method} for ${path}` });
        const body = method === "POST" ? await readBody(req) : undefined;
        return json(res, 200, route.run(body, cfg));
      }
      return json(res, 404, { error: "Not found" });
    } catch (e) {
      const status = (e as { status?: number }).status;
      if (e instanceof UserInputError) return json(res, 400, { error: e.message });
      if (status) return json(res, status, { error: (e as Error).message });
      console.error(JSON.stringify({ level: "error", path, error: e instanceof Error ? e.name : "unknown" }));
      if (!res.headersSent) return json(res, 500, { error: "Something went wrong on our side. Please try again." });
      res.end();
    }
  };
}

export function start(cfg: Config = loadConfig()) {
  const server = createServer(createApp(cfg));
  server.requestTimeout = 30_000;
  server.listen(cfg.port, "0.0.0.0", () => console.log(JSON.stringify({ msg: "listening", port: cfg.port })));
  return server;
}

// Start unless running under the test runner. Hosts such as Hostinger start the entry file through a
// wrapper, so process.argv[1] is not this file and an argv check would never call listen().
const autoStart = !process.env.VITEST && process.env.TS_NO_AUTOSTART !== "1";
if (autoStart) start();
