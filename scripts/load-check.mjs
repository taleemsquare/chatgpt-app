// Quick load sanity check against the built bundle: node scripts/load-check.mjs
import { spawn } from "node:child_process";
const PORT = 3955;
const child = spawn("node", ["dist/server.mjs"], { env: { ...process.env, PORT: String(PORT), PUBLIC_BASE_URL: `http://127.0.0.1:${PORT}`, RATE_LIMIT_PER_MIN: "1000000" }, stdio: ["ignore", "ignore", "inherit"] });
const base = `http://127.0.0.1:${PORT}`;
for (let i = 0; i < 50; i++) { try { if ((await fetch(base + "/healthz")).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
const mcp = (name, args) => fetch(base + "/mcp", { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }) });
const rest = (p, b) => fetch(base + p, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) });
const jobs = [
  () => mcp("find_skills_check", { grade: 5, subject: "math", country: "US" }),
  () => mcp("practice_questions", { topic: "fractions", count: 10 }),
  () => mcp("solve_step_by_step", { calculator: "percent_of", inputs: { percent: 20, whole: 150 } }),
  () => mcp("tutoring_options", { concern: "fractions", grade: 4, country: "US" }),
  () => rest("/api/skills-check", { grade: 7, subject: "english", country: "UK" }),
  () => rest("/api/worksheet", { topics: ["algebra"], count: 20 }),
  () => fetch(base + "/files/worksheet/" + encodeURIComponent("m~one-step-equations~x~20~12345~us") + ".pdf?paper=a4&answers=1"),
];
const TOTAL = 3000, CONC = 40;
const lat = []; let bad = 0, next = 0, limited = 0;
async function worker() {
  while (next < TOTAL) {
    const i = next++; const t = performance.now();
    try { const r = await jobs[i % jobs.length](); await r.arrayBuffer(); if (r.status === 429) limited++; else if (!r.ok) bad++; } catch { bad++; }
    lat.push(performance.now() - t);
  }
}
const t0 = performance.now();
await Promise.all(Array.from({ length: CONC }, worker));
const secs = (performance.now() - t0) / 1000;
lat.sort((a, b) => a - b);
const q = (p) => lat[Math.floor(lat.length * p)].toFixed(1);
console.log(JSON.stringify({ requests: TOTAL, concurrency: CONC, seconds: +secs.toFixed(1), rps: Math.round(TOTAL / secs), p50_ms: +q(0.5), p95_ms: +q(0.95), p99_ms: +q(0.99), errors: bad, rate_limited_429: limited }));
child.kill();
if (bad > 0) process.exit(1);
