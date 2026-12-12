// Builds release/taleemsquare-chatgpt-app.zip: only what Hostinger needs to run `node dist/server.mjs`.
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
execFileSync("node", ["scripts/build.mjs"], { stdio: "inherit" });
rmSync("release", { recursive: true, force: true });
mkdirSync("release/app/dist", { recursive: true });
cpSync("dist/server.mjs", "release/app/dist/server.mjs");
writeFileSync("release/app/package.json", JSON.stringify({ name: "taleemsquare-chatgpt-app", version: "1.0.0", private: true, type: "module", main: "dist/server.mjs", scripts: { start: "node dist/server.mjs" }, engines: { node: ">=22" } }, null, 2));
execFileSync("zip", ["-qr", "../taleemsquare-chatgpt-app.zip", "."], { cwd: "release/app" });
console.log("release/taleemsquare-chatgpt-app.zip ready");
