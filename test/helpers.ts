import { VERIFIED_PATHS, NOINDEX_PATHS, isVerified } from "../src/lib/website-routing.js";

/** Every https://taleemsquare.com URL found anywhere in a value. */
export function collectLinks(v: unknown, out: string[] = []): string[] {
  if (typeof v === "string") {
    for (const m of v.matchAll(/https:\/\/taleemsquare\.com[^\s"')]*/g)) out.push(m[0]);
  } else if (Array.isArray(v)) v.forEach((x) => collectLinks(x, out));
  else if (v && typeof v === "object") Object.values(v).forEach((x) => collectLinks(x, out));
  return out;
}

export function assertLinkOk(link: string, source: "chatgpt_app" | "chatgpt_gpt") {
  const u = new URL(link);
  if (u.origin !== "https://taleemsquare.com") throw new Error(`not a taleemsquare link: ${link}`);
  if (!isVerified(u.pathname)) throw new Error(`unverified path ${u.pathname}`);
  if (![...VERIFIED_PATHS, ...NOINDEX_PATHS].includes(u.pathname as never)) throw new Error("path list mismatch");
  const keys = [...u.searchParams.keys()].sort();
  if (keys.join(",") !== "utm_campaign,utm_content,utm_medium,utm_source") throw new Error(`bad params ${keys}`);
  if (u.searchParams.get("utm_source") !== source) throw new Error(`bad source ${link}`);
  if (u.searchParams.get("utm_medium") !== "app_referral") throw new Error("bad medium");
  if (u.searchParams.get("utm_campaign") !== "taleemsquare_learning") throw new Error("bad campaign");
  const c = u.searchParams.get("utm_content")!;
  if (!/^[a-z0-9_]{1,40}$/.test(c)) throw new Error(`bad content ${c}`);
}
