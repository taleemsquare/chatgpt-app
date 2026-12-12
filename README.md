# TaleemSquare Math & Reading Help: ChatGPT app and Custom GPT backend

One Node 22 server (no database, no accounts, nothing stored) that powers:

1. a **ChatGPT app** (OpenAI Apps SDK: MCP server over Streamable HTTP at `/mcp` plus a widget), and
2. a **Custom GPT** (REST "Actions" under `/api`, described in `gpt/openapi.yaml`).

Both use the open-source `@taleemsquare/*` packages (vendored in `vendor/`) for questions, marking, calculators, reports and worksheets.

## Endpoints

| Path | Purpose |
| --- | --- |
| `POST /mcp` | MCP, stateless Streamable HTTP, JSON responses |
| `POST /api/skills-check`, `/api/skills-check/answers`, `/api/practice`, `/api/practice/check`, `/api/solve`, `/api/worksheet`, `/api/tutoring-options`; `GET /api/calculators` | REST actions for the Custom GPT |
| `GET /files/worksheet/<id>.pdf\|.html?paper=a4\|letter&answers=0\|1` | Worksheet files, rebuilt from the id on request (nothing stored) |
| `GET /privacy`, `/terms`, `/healthz`, `/logo.png` | Policy pages, health check, icon |
| `GET /.well-known/openai-apps-challenge` | Domain verification token (from `OPENAI_APPS_CHALLENGE`) |

## MCP tools (all read-only, no login)

`find_skills_check`, `check_skills_answers`, `practice_questions`, `check_answer`, `solve_step_by_step` (31 calculators), `make_worksheet`, `tutoring_options`. Each has `readOnlyHint: true`, `destructiveHint: false`, `openWorldHint: false`. Six carry the widget (`ui.resourceUri` plus the `openai/outputTemplate` alias); `check_answer` is `openai/widgetAccessible` so the widget can call it.

Widget: `src/widget/widget.html` (vanilla JS, no network, strict empty CSP). It talks to the host with the MCP Apps JSON-RPC bridge (`ui/initialize`, `ui/notifications/tool-result`, `tools/call`, `ui/open-link`, `ui/message`) and uses `window.openai.callTool / openExternal / sendFollowUpMessage` when present.

## Develop

```bash
npm install
npm test            # 88 tests: unit, MCP over HTTP, REST, widget DOM, packaging
npm run typecheck
npm run build       # dist/server.mjs (single file, everything bundled)
npm run load        # load sanity check against the built bundle
PORT=3000 PUBLIC_BASE_URL=http://localhost:3000 node dist/server.mjs
```

Try it with the MCP Inspector: `npx @modelcontextprotocol/inspector` and connect to `http://localhost:3000/mcp` (Streamable HTTP).

## Links and privacy rules

- Every taleemsquare.com link comes from `src/lib/website-routing.ts` (`VERIFIED_PATHS`, `tutoringPath()`, `bookingPath()`), copied from the mobile app package. Tests fail on any other path.
- UTMs: `utm_source=chatgpt_app` (MCP) or `chatgpt_gpt` (REST), `utm_medium=app_referral`, `utm_campaign=taleemsquare_learning`, `utm_content=<tool_step>`. Nothing about a child ever goes in a URL.
- Tutoring facts allowed in output are fixed in `src/lib/facts.ts`. No prices, ratings, results or guarantees. No `/pricing` link (OpenAI rule 5.1 forbids showing subscription plans).
- Logs contain time, path, status and duration only.

## Deploy on Hostinger (hPanel Node.js app, no Docker)

Needs a Hostinger plan with Node.js Web Apps (Business, Cloud or VPS) and Node 22.

1. Locally: `npm install && npm test && npm run package`. This creates `release/taleemsquare-chatgpt-app.zip` (only `dist/server.mjs` and a tiny `package.json`).
2. hPanel > Websites > Add website > **Node.js Apps** > Upload your website files, and upload the ZIP. (Or connect a Git repo and set the build command to `npm ci && npm run build`.)
3. Settings: Node.js version **22.x**; Application root: the uploaded folder; Startup file / entry point: `dist/server.mjs`; Start command (if asked): `node dist/server.mjs`. No install command is needed for the ZIP.
4. Environment variables: `PUBLIC_BASE_URL=https://apps.taleemsquare.com` (required, used in worksheet links). `PORT` is normally supplied by Hostinger; if not, set `PORT` to the value hPanel shows. Optional: `OPENAI_APPS_CHALLENGE`, `WIDGET_DOMAIN`, `RATE_LIMIT_PER_MIN`.
5. Domain: create the subdomain `apps.taleemsquare.com` (DNS A or CNAME record to Hostinger as hPanel instructs) and attach it to this Node.js app. Enable the free SSL certificate and force HTTPS. Do not change anything on taleemsquare.com itself.
6. Start or restart the app. Check:
   - `https://apps.taleemsquare.com/healthz` returns `{"ok":true}`
   - `https://apps.taleemsquare.com/privacy` shows the policy
   - `curl -s -X POST https://apps.taleemsquare.com/mcp -H 'content-type: application/json' -H 'accept: application/json, text/event-stream' -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'` lists 7 tools
7. To update: run `npm run package`, upload the new ZIP, restart.

## Folders

`src/` server, tools, widget · `vendor/` the built `@taleemsquare/*` packages (copied from `k12-learning-tools`, MIT) · `gpt/` Custom GPT package · `listing/` directory copy, reviewer tests, screenshots plan · `test/` vitest · `scripts/` build, package, load check
