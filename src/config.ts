export interface Config {
  port: number;
  baseUrl: string;
  /** Optional: value for /.well-known/openai-apps-challenge (OpenAI domain verification). */
  appsChallenge: string;
  /** Optional: dedicated widget origin for _meta.ui.domain, if OpenAI asks for one at submission. */
  widgetDomain: string;
  /** Requests per minute per client address (OpenAI calls from a small set of addresses, so keep this generous). */
  rateLimitPerMin: number;
}
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  return {
    port: Number(env.PORT ?? 3000),
    baseUrl: (env.PUBLIC_BASE_URL ?? "https://apps.taleemsquare.com").replace(/\/$/, ""),
    appsChallenge: env.OPENAI_APPS_CHALLENGE ?? "",
    widgetDomain: env.WIDGET_DOMAIN ?? "",
    rateLimitPerMin: Number(env.RATE_LIMIT_PER_MIN ?? 1200),
  };
}
