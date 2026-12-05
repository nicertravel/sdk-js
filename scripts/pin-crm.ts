/** Apply the contract selection default to the pinned Forge transport after generation. */
import { crmContract } from "./crm-contract";

const document = await Bun.file("openapi.json").json();
const resource = crmContract(document.paths) === "resource";
const transport = Bun.file("src/_/transport.ts");
const source = await transport.text();
// Forge 0.3.0 creates one transport for the root client and all resource subpaths.
// Install the contract default before Forge merges the client's and caller's headers.
const anchor = "    const headers = new Headers({ accept: 'application/json' });";
if (source.indexOf(anchor) < 0 || source.indexOf(anchor) !== source.lastIndexOf(anchor)) {
  throw new Error("Review the generated transport before enabling CRM release routing.");
}
const pin = [
  anchor,
  '    const runtime = globalThis as { process?: { versions?: { node?: string } } };',
  '    if (runtime.process?.versions?.node && (url.origin === "https://api.nicer.travel" || url.origin === "https://api.dev.nicer.travel")) {',
  '      headers.set("user-agent", "nicer-sdk/1");',
  '    }',
  `    const resourceCrm = ${resource};`,
  '    if (resourceCrm && (url.origin === "https://api.nicer.travel" || url.origin === "https://api.dev.nicer.travel")',
  '      && (url.pathname.startsWith("/crm/") || url.pathname === "/openapi.json" || url.pathname === "/openapi.yml")) {',
  '      headers.set("x-nicer-crm-contract", "resource");',
  '    }',
].join("\n");
await Bun.write(transport, source.replace(anchor, pin));
