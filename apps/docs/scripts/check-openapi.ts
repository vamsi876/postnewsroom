import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

process.env.DATABASE_URL ??= "postgresql://postnewsroom:postnewsroom@127.0.0.1:5432/postnewsroom";
process.env.TOKEN_ENCRYPTION_KEY ??= "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => canonical(item));
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      out[key] = canonical((value as Record<string, unknown>)[key]);
    }
    return out;
  }
  return value;
}

function pretty(value: unknown): string {
  return `${JSON.stringify(canonical(value), null, 2)}\n`;
}

const write = process.argv.includes("--write");
const specFile = join(process.cwd(), "openapi", "openapi.json");
const appFile = join(process.cwd(), "../api/src/app.ts");

const openapi = await import("../../api/src/openapi.ts");
const document = openapi.buildOpenApi();
const next = pretty(document);
const source = readFileSync(appFile, "utf8");
const routes = openapi.httpRoutesFromSource(source);
const documented = new Set<string>();
for (const [path, methods] of Object.entries(document.paths)) {
  for (const method of Object.keys(methods)) documented.add(`${method} ${path}`);
}
const actual = new Set(routes.map((route: { method: string; path: string }) => `${route.method} ${route.path}`));
const missing = [...actual].filter((item) => !documented.has(item));
const extra = [...documented].filter((item) => !actual.has(item));
if (missing.length || extra.length) {
  console.error("OpenAPI operations do not match apps/api/src/app.ts");
  if (missing.length) console.error("Missing from spec:", missing.join(", "));
  if (extra.length) console.error("Not in app.ts:", extra.join(", "));
  process.exit(1);
}

mkdirSync(join(process.cwd(), "openapi"), { recursive: true });
if (write) {
  writeFileSync(specFile, next);
  console.log(`Wrote ${specFile}`);
  process.exit(0);
}

let current = "";
try {
  current = readFileSync(specFile, "utf8");
} catch {
  current = "";
}
if (current !== next) {
  console.error("apps/docs/openapi/openapi.json is stale. Run pnpm --filter @postnewsroom/docs openapi:generate and commit the file.");
  process.exit(1);
}
console.log("OpenAPI document matches the route table and the committed spec.");
