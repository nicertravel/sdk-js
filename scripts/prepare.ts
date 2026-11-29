/**
 * Writes the copy of Nicer's OpenAPI document that Cloudflare Forge generates
 * this package from: `openapi.sdk.json`, made from the `openapi.json` that
 * `bun run openapi` fetched.
 *
 * It is the fetched document with one difference: strings lose their `date`
 * and `date-time` format. Forge turns those formats into `Temporal` values,
 * which not every browser Nicer's apps run in has; without the format a date
 * stays the ISO text the API sends, which is what every screen already reads.
 *
 * Run: `bun run generate` (after `bun run openapi`).
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const DATE_FORMATS = new Set(["date", "date-time"]);

/** A JSON value, as the OpenAPI document is made of. */
type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

/** Whether an entry of a schema is the format of a date string. */
const isDateFormat = (key: string, value: Json): boolean =>
  key === "format" && typeof value === "string" && DATE_FORMATS.has(value);

/** `node` without the format of its date strings, at any depth. */
const withPlainDates = (node: Json): Json => {
  if (Array.isArray(node)) {
    return node.map((item) => withPlainDates(item));
  }
  if (node === null || typeof node !== "object") {
    return node;
  }
  return Object.fromEntries(
    Object.entries(node)
      .filter(([key, value]) => !isDateFormat(key, value))
      .map(([key, value]) => [key, withPlainDates(value)])
  );
};

const fetched = JSON.parse(
  readFileSync(path.join(ROOT, "openapi.json"), "utf-8")
) as Json;
const prepared = JSON.stringify(withPlainDates(fetched), null, 2);
if (/"format": "date(?:-time)?"/u.test(prepared)) {
  throw new Error("A date format is left in the document for the SDK.");
}
writeFileSync(path.join(ROOT, "openapi.sdk.json"), `${prepared}\n`);
