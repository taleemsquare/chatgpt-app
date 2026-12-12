import { bookingPath, isVerified, SITE, type VerifiedPath } from "./website-routing.js";

/** Which ChatGPT surface a link comes from. Brief: SHARED-BRIEF.md UTM table. */
export type Surface = "app" | "gpt";

export const UTM = {
  app: { utm_source: "chatgpt_app", utm_medium: "app_referral", utm_campaign: "taleemsquare_learning" },
  gpt: { utm_source: "chatgpt_gpt", utm_medium: "app_referral", utm_campaign: "taleemsquare_learning" },
} as const;

/**
 * A link to a verified taleemsquare.com page with campaign tags.
 * Only the surface and the tool name go into the URL. Never anything about a child
 * (no name, grade, answers, scores, email).
 */
export function tsLink(path: VerifiedPath, surface: Surface, content: string): string {
  if (!isVerified(path)) throw new Error(`unverified path ${path}`);
  const safe = content.toLowerCase().replace(/[^a-z0-9_]/g, "_").slice(0, 40);
  const q = new URLSearchParams({ ...UTM[surface], utm_content: safe });
  return `${SITE}${path}?${q.toString()}`;
}

export const BOOKING_LABEL = "Book a free 45-minute assessment with a TaleemSquare teacher";

export function bookingLink(subject: "math" | "english", surface: Surface, content: string) {
  return { label: BOOKING_LABEL, url: tsLink(bookingPath(subject), surface, content) };
}
