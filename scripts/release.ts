/**
 * Release metadata for @nicertravel/sdk.
 *
 * The content hash says whether there is anything to generate: the SHA-256
 * hex of `openapi.json` as canonical JSON (object keys sorted at every depth,
 * arrays in order, no whitespace) without `info.version`, so the same API
 * under a new version number hashes the same.
 *
 * Versions come from the versions npm already has, never from commits:
 *
 * - stable (`main`, npm tag `latest`): the highest stable version with its
 *   minor raised, or 1.0.0 when there is none;
 * - beta (`dev`, npm tag `beta`): that next stable version with `-beta.N`,
 *   N one more than the highest beta already published for it.
 *
 * Versions below 1.0.0 do not count, such as the 0.0.0 placeholder published
 * by hand only to create the package on npm, so the first stable version is
 * 1.0.0 and the first beta is 1.0.0-beta.1.
 *
 *   bun scripts/release.ts hash            prints the hash of openapi.json
 *   bun scripts/release.ts record          writes openapi.json's release and hash to package.json's nicer.openapi
 *   bun scripts/release.ts next <channel>  prints the next `stable` or `beta` version after the versions in the
 *                                          JSON on standard input (`npm view @nicertravel/sdk versions --json`)
 */
import path from "node:path";
import { crmContract } from "./crm-contract";

const ROOT = path.resolve(import.meta.dirname, "..");

/** A JSON value. */
type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

/** `value` as canonical JSON text. */
const canonical = (value: Json): string =>
  Array.isArray(value)
    ? `[${value.map(canonical).join(",")}]`
    : value !== null && typeof value === "object"
      ? `{${Object.keys(value)
          .sort()
          .map(
            (key) => `${JSON.stringify(key)}:${canonical(value[key] as Json)}`
          )
          .join(",")}}`
      : JSON.stringify(value);

/** The release (`info.version`) of `openapi.json`, and the hash of its content. */
const openapi = async (): Promise<{ release: string; sha256: string; crmContract: "resource" | "legacy" }> => {
  const document = await Bun.file(path.join(ROOT, "openapi.json")).json();
  const release: string = document.info.version;
  delete document.info.version;
  return {
    release,
    crmContract: crmContract(document.paths),
    sha256: new Bun.CryptoHasher("sha256")
      .update(canonical(document))
      .digest("hex"),
  };
};

const STABLE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/u;

/** The highest stable version of `published` from 1.0.0 up, with its minor raised; 1.0.0 when there is none. */
const nextStable = (published: readonly string[]): string => {
  const [highest] = published
    .filter((version) => STABLE.test(version))
    .map(
      (version) => version.split(".").map(Number) as [number, number, number]
    )
    .filter(([major]) => major >= 1)
    .sort((a, b) => b[0] - a[0] || b[1] - a[1] || b[2] - a[2]);
  return highest ? `${highest[0]}.${highest[1] + 1}.0` : "1.0.0";
};

/** The next stable version as a beta, numbered one more than its highest beta in `published`. */
const nextBeta = (published: readonly string[]): string => {
  const prefix = `${nextStable(published)}-beta.`;
  const betas = published
    .filter((version) => version.startsWith(prefix))
    .map((version) => version.slice(prefix.length))
    .filter((number) => /^(0|[1-9]\d*)$/u.test(number))
    .map(Number);
  return `${prefix}${Math.max(0, ...betas) + 1}`;
};

switch (process.argv[2]) {
  case "hash": {
    console.log((await openapi()).sha256);
    break;
  }
  case "record": {
    const file = path.join(ROOT, "package.json");
    const pkg = await Bun.file(file).json();
    pkg.nicer = { ...pkg.nicer, openapi: await openapi() };
    await Bun.write(file, `${JSON.stringify(pkg, null, 2)}\n`);
    break;
  }
  case "next": {
    const channel = process.argv[3];
    if (channel !== "stable" && channel !== "beta") {
      console.error("usage: bun scripts/release.ts next stable|beta");
      process.exit(2);
    }
    // npm prints a single version as a string, several as an array.
    const published = ([] as unknown[])
      .concat(JSON.parse(await Bun.stdin.text()))
      .map(String);
    console.log(
      channel === "stable" ? nextStable(published) : nextBeta(published)
    );
    break;
  }
  default: {
    console.error("usage: bun scripts/release.ts hash|record|next stable|beta");
    process.exit(2);
  }
}
