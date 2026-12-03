/** Fetch and validate the resource API document used by generation and publication. */
import { execFileSync } from "node:child_process";
import { crmContract } from "./crm-contract";

const source = process.env.OPENAPI_URL;
if (!source) throw new Error("Set OPENAPI_URL to the document to fetch.");
const url = new URL(source);
const nicer = (url.origin === "https://api.nicer.travel" || url.origin === "https://api.dev.nicer.travel")
  && url.pathname === "/openapi.json";
const headers = nicer ? ["--header", "X-Nicer-CRM-Contract: resource"] : [];
const text = execFileSync("curl", [
  "--fail", "--silent", "--show-error", "--proto", "=https",
  "--max-redirs", "0", "--max-filesize", "33554432", "--max-time", "60",
  ...headers, "--", source,
], { maxBuffer: 33554432, encoding: "utf8" });
if (nicer && crmContract(JSON.parse(text).paths) !== "resource") {
  throw new Error(`The resource CRM contract is not active at ${url.origin}. Keep the current release.`);
}
await Bun.write("openapi.json", text);
