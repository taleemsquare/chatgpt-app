const page = (title: string, body: string) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<style>body{font:16px/1.6 system-ui,sans-serif;max-width:46rem;margin:2rem auto;padding:0 1rem;color:#1b2430}h1{font-size:1.6rem}h2{font-size:1.15rem;margin-top:1.6rem}a{color:#0f766e}</style></head><body>${body}</body></html>`;

export const PRIVACY_HTML = page(
  "Privacy policy: TaleemSquare Math & Reading Help",
  `<h1>Privacy policy: TaleemSquare Math &amp; Reading Help</h1>
<p><strong>Last updated: 12 December 2026.</strong> This policy covers the TaleemSquare Math &amp; Reading Help app in ChatGPT and the matching Custom GPT. It is operated by TaleemSquare (<a href="https://taleemsquare.com">taleemsquare.com</a>).</p>
<h2>The short version</h2>
<ul><li>No accounts. No sign-in.</li><li>We do not ask for, collect or store names, emails, ages, photos, or any personal information about parents or children.</li><li>We do not store the answers you give or the reports we write.</li><li>We do not use cookies, advertising, analytics or tracking tools, and we do not sell or share data.</li></ul>
<h2>What the app receives</h2>
<p>When ChatGPT calls the app, it sends only what a tool needs: a grade, a subject, a country, a topic, a list of answers to short quiz questions, or the numbers for a calculator. This is used only to produce the result in that same request and is then discarded. Please do not type a child's name or other personal details into the app. The app does not need them.</p>
<h2>Categories, purpose, recipients, retention</h2>
<ul><li><strong>Data categories:</strong> quiz settings (grade, subject, country, topic), quiz answers, calculator inputs. No personal identifiers.</li><li><strong>Purpose:</strong> to generate questions, mark answers, write a parent report, solve a problem, or build a worksheet.</li><li><strong>Recipients:</strong> none. Data is processed on our server and is not sent to any other company. OpenAI, which runs ChatGPT, handles your conversation under its own privacy policy.</li><li><strong>Retention:</strong> none. Nothing is saved after the response is sent.</li></ul>
<h2>Server logs</h2>
<p>Our server keeps basic operational logs (time, which tool was called, how long it took, and whether it worked) to keep the service running. The logs contain no answers, no names and no other personal data. We do not log request contents.</p>
<h2>Links to TaleemSquare</h2>
<p>Some results include optional, clearly labelled links to pages on taleemsquare.com, for example to book a free assessment. Links carry only a campaign tag that names this app (such as <code>utm_source=chatgpt_app</code>). They never include anything about your child. If you follow a link, the TaleemSquare website's own <a href="https://taleemsquare.com/privacy-policy">privacy policy</a> applies. Following a link is always your choice.</p>
<h2>Children</h2>
<p>This app is for parents and guardians, and for students aged 13 and over. Younger children should use it only with a parent or guardian, who is the person using the app. We do not knowingly collect any information from children.</p>
<h2>Your controls</h2>
<p>Because we store nothing, there is nothing to access, correct or delete. You can stop using the app at any time by removing it in ChatGPT settings.</p>
<h2>Changes and contact</h2>
<p>If this policy changes, the date above will change. Questions: <a href="https://taleemsquare.com/contact">taleemsquare.com/contact</a>.</p>`,
);

export const TERMS_HTML = page(
  "Terms of use: TaleemSquare Math & Reading Help",
  `<h1>Terms of use: TaleemSquare Math &amp; Reading Help</h1>
<p><strong>Last updated: 12 December 2026.</strong></p>
<ul><li>The app gives free practice questions, short practice checks, worked solutions and printable worksheets.</li><li>Skills checks are short practice checks, not standardised tests, school grades or a diagnosis of any learning difference. Talk to your child's teacher about any concern.</li><li>We try to make every answer correct, but we cannot guarantee it. Please check important work.</li><li>The app is for parents and guardians, and students aged 13 and over. It does not need or want personal information.</li><li>Links to taleemsquare.com are optional. Booking a free assessment needs no payment or card details.</li><li>The service is provided as is and may change or stop at any time.</li></ul>
<p>Privacy: <a href="/privacy">privacy policy</a>. Contact: <a href="https://taleemsquare.com/contact">taleemsquare.com/contact</a>.</p>`,
);

export const HOME_HTML = page(
  "TaleemSquare Math & Reading Help",
  `<h1>TaleemSquare Math &amp; Reading Help</h1><p>This server powers the TaleemSquare Math &amp; Reading Help app in ChatGPT and the matching Custom GPT. It has no accounts and stores no data.</p><p><a href="/privacy">Privacy policy</a> | <a href="/terms">Terms</a> | <a href="https://taleemsquare.com">taleemsquare.com</a></p>`,
);
