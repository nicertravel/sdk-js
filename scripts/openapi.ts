/** Fetch the public API document used by generation and publication. */
import { execFileSync } from "node:child_process";

const source = process.env.OPENAPI_URL;
if (!source) throw new Error("Set OPENAPI_URL to the document to fetch.");
const text = execFileSync("curl", [
  "--fail", "--silent", "--show-error", "--proto", "=https",
  "--max-redirs", "0", "--max-filesize", "33554432", "--max-time", "60",
  "--", new URL(source).href,
], { maxBuffer: 33554432, encoding: "utf8" });
await Bun.write("openapi.json", text);
