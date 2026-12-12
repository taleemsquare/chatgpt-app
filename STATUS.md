# STATUS: TaleemSquare ChatGPT app and Custom GPT (12 Dec 2026)

Nothing has been published, uploaded, registered or submitted. taleemsquare.com was not touched.

## What is ready

| Item | Where | State |
| --- | --- | --- |
| MCP server (Streamable HTTP, stateless) with 7 read-only tools | `src/mcp.ts`, `src/lib/engine.ts`, `src/lib/calculators.ts` | built, tested |
| Widget (skills check, parent report, practice, worksheet, tutoring options, step-by-step) | `src/widget/widget.html` | built, DOM-tested with mocked host |
| REST actions for the Custom GPT (8 endpoints) | `src/rest.ts` | built, tested |
| Worksheet PDF/HTML files rebuilt from id (nothing stored) | `src/server.ts` | built, tested |
| Privacy policy, terms, health, logo, domain-challenge routes | `src/pages.ts`, `src/server.ts` | built |
| Single-file bundle `dist/server.mjs` (2.2 MB) and Hostinger ZIP | `npm run build`, `npm run package` -> `release/taleemsquare-chatgpt-app.zip` | built, started standalone and checked |
| Custom GPT package | `gpt/` (instructions 4.0k chars, openapi.yaml, name, description, starters, privacy URL, profile image) | ready to paste |
| Directory listing copy, reviewer test cases (5 positive, 3 negative), screenshots plan | `listing/` | ready |
| Tests | `test/` | **88 passing** (routing and links, 31 calculators, engine, MCP client over HTTP for every tool, every REST action, widget DOM, GPT package limits) |
| Load sanity check | `npm run load` | 3,000 mixed requests (MCP, REST, PDFs), 40 concurrent: 0 errors, 235 to 400 req/s across runs, p50 74 to 148 ms, p95 236 to 334 ms, p99 under 500 ms on this shared sandbox |

Product behaviour (as briefed): parent describes the struggle -> 9 to 10 question skills check (3 skills x 3 questions for math, passage + 2 skills for reading; non-adaptive so the published "secure" rule can be met) -> parent report with gaps and free practice first -> the labelled button "Book a free 45-minute assessment with a TaleemSquare teacher" appears only when gaps are broad (2+ skills need practice, or a skill needs practice and overall is under 50%, or overall under 40%, and at least 4 answered), or when the parent asks about tutoring. Booking goes to `/free-math-assessment` (math) or `/online-reading-tutoring` (English); the tutoring page comes from `tutoringPath()`. Only the owner-approved facts are ever stated; no prices, ratings or results.

## Deploy steps (exact)

1. `cd /home/claude/w/chatgpt-app && npm install && npm test && npm run package`
2. Hostinger hPanel > Websites > Add website > Node.js Apps (Business/Cloud/VPS plan with Node.js; choose Node 22). Upload `release/taleemsquare-chatgpt-app.zip`. Startup file `dist/server.mjs`.
3. Env vars: `PUBLIC_BASE_URL=https://apps.taleemsquare.com` (required); `PORT` if Hostinger does not set it; later `OPENAI_APPS_CHALLENGE` (token from the OpenAI domain verification step).
4. Create subdomain `apps.taleemsquare.com`, attach it to the Node app, enable SSL and force HTTPS.
5. Verify `/healthz`, `/privacy`, `/terms`, and the `tools/list` curl in README.md.
6. In ChatGPT: Settings > Apps & Connectors > Advanced > enable Developer mode > Create app > MCP server URL `https://apps.taleemsquare.com/mcp`, no auth. Run all 8 reviewer test cases by hand, on web and on the ChatGPT mobile app, before submitting. Also run `npx @modelcontextprotocol/inspector` against the live URL.
7. Custom GPT: follow `gpt/README.md` (paste instructions, openapi.yaml, set privacy URL).

## Submission steps (OpenAI Platform)

Based on the Apps SDK docs read on 12 Dec 2026 (app submission guidelines and the submission page; OpenAI's current docs are in transition between the words "apps" and "plugins", so check the dashboard labels).

1. platform.openai.com > Settings > Organization > **Verification**: complete individual or business verification so the app can publish under "TaleemSquare" (business verification needs company documents). Only an organization Owner can submit; others need "Apps Management: Write".
2. Dashboard > Apps (or Plugins) > **Create draft** under the verified identity.
3. Fields: displayName `TaleemSquare Math & Reading` (max 30 characters), short description `Math and reading help` (max 30), long description (max 4,000), developer name `TaleemSquare`, category Education, icon (square PNG/SVG, 48 px or larger, under 5 MiB: `public/logo-256.png`), website `https://taleemsquare.com`, support URL, **privacy policy URL** `https://apps.taleemsquare.com/privacy`, **terms URL** `https://apps.taleemsquare.com/terms` (all HTTPS), authentication: none. Copy is in `listing/app-listing.md`.
4. **MCP server**: URL `https://apps.taleemsquare.com/mcp` (one server only). Complete **domain verification**: put the token OpenAI gives you in `OPENAI_APPS_CHALLENGE` and restart (served at `/.well-known/openai-apps-challenge`). Let the tool scan finish and fix any finding. Declare the widget CSP: connect and resource domains none; no iframes; no third-party domains. If the form asks for a dedicated widget domain, set `WIDGET_DOMAIN` and redeploy.
5. **Review information**: no test credentials needed (no login). Paste 5 positive and 3 negative test cases from `listing/reviewer-test-cases.md`, a 1 to 2 minute walkthrough video URL, screenshots per `listing/screenshots-plan.md`, release notes.
6. Accept the policy attestations and submit. One review can be active at a time. Rejections arrive by email and can be appealed by replying. After approval, choose when to publish. Respond to OpenAI emails quickly (non-response can lead to removal).

## Risks (what could get it rejected, most likely first)

1. **Commerce and ads (guidelines 5.1, 5.4).** Commerce is limited to physical goods; apps may not link to checkout or upgrade pages or show subscription plans, and must not be an ad vehicle. Mitigations built in: no prices, no `/pricing` link, no payment of any kind, the booking link is a free assessment, it is shown only when the report shows broad gaps or the parent asks about tutoring, and free practice is always recommended first. A reviewer could still call the booking button a lead-gen/ad. Be ready to explain it as an optional link to the developer's own educational service, and be ready to remove the button from the widget (keep the page link) if asked.
2. **Age (3.2).** Apps must not explicitly target children under 13. The app is written for parents and students 13+, asks nothing from children, and says so in the listing, but K-5 practice content may draw a question. Keep the listing wording parent-first. Do not add child-directed copy or mascots.
3. **Name and description limits.** displayName must be 30 characters or fewer, so the listing uses "TaleemSquare Math & Reading". Do not add "MCP" or "Plugin". Do not claim unverifiable things (best, number of users, results).
4. **Accuracy and demo quality (1.2).** Reviewers test for wrong answers and errors. Practice and checks are generated and marked by tested code, errors return readable messages. The skills checks are labelled as short practice checks, not diagnosis.
5. **Privacy policy (4.1).** Served from our own domain, covers categories, purposes, recipients, retention and controls. If Hostinger's access logs keep IP addresses at the platform level, mention it in the policy (the app itself logs none).
6. **Host compatibility not yet proven in real ChatGPT.** The widget uses the MCP Apps bridge (protocol version 2026-01-26) and falls back to `window.openai`. It is tested against mocks, not against ChatGPT itself. Developer-mode testing (deploy step 6) is the real gate. If the widget does not render, check the resource mime type `text/html;profile=mcp-app` and that the tool result carries `structuredContent` with a `kind` field.
7. **Hosting.** Hostinger Node.js apps behind their proxy: confirm POST `/mcp` works over HTTPS with JSON responses and that the app does not sleep on idle (cold starts can cause ChatGPT time-outs). A VPS is the safe fallback. The rate limit is per client address; OpenAI calls come from a small set of addresses, so it is set generously (1,200 per minute).
8. **Link freshness.** `VERIFIED_PATHS` was checked against the 11 Dec 2026 sitemap snapshot (test-enforced). Re-run the mobile app's `scripts/verify-urls.mjs` against the live site before submission. This sandbox cannot reach taleemsquare.com, so live HTTP 200s were not re-checked here.
9. **Custom GPT policy.** GPT Store listings with Actions need a privacy policy URL and a verified builder profile (domain verification) to be public. Instructions forbid asking for child data.
10. **Fixed worksheet links are public by design.** Anyone with a worksheet link can open it; content is generic practice, no personal data.

## Open items for the publisher

- Support email (the listing uses taleemsquare.com/contact).
- A 512 px square logo export (only 192 and 256 px versions were available).
- Screenshots and the walkthrough video (need the live ChatGPT app).
- Confirm that `https://taleemsquare.com/app/privacy-policy` (live, noindex) is also acceptable as the privacy URL; the app's own `/privacy` page is the primary one.
