import type { Json, Operation, Spec } from "./spec";
import { resolveRef } from "./spec";

const SERVER = "http://127.0.0.1:4000";

export type Samples = { curl: string; typescript: string; python: string; cli: string };

export function samplesFor(spec: Spec, op: Operation): Samples {
  const url = `${SERVER}${fillPath(op.path)}${queryString(op)}`;
  const body = exampleBody(spec, op);
  const multipart = isMultipart(op);
  const manager = op.auth === "manager";
  return {
    curl: curlSample(op, url, body, multipart, manager),
    typescript: tsSample(op, url, body, multipart, manager),
    python: pySample(op, url, body, multipart, manager),
    cli: cliSample(op),
  };
}

function fillPath(path: string): string {
  return path.replace("{id}", "id_here").replace("{token}", "token_here").replace("{key}", "creator");
}

function queryString(op: Operation): string {
  const parts: string[] = [];
  for (const param of op.parameters) {
    if (!param || typeof param !== "object" || Array.isArray(param)) continue;
    if (param.in !== "query") continue;
    if (param.required !== true && param.name !== "brandId") continue;
    const name = typeof param.name === "string" ? param.name : "";
    if (!name) continue;
    const value = name === "brandId" ? "br_coffee" : name === "status" ? "PENDING" : "";
    if (value) parts.push(`${encodeURIComponent(name)}=${encodeURIComponent(value)}`);
  }
  return parts.length ? `?${parts.join("&")}` : "";
}

function isMultipart(op: Operation): boolean {
  const body = op.requestBody;
  if (!body || typeof body !== "object" || Array.isArray(body)) return false;
  const content = body.content;
  if (!content || typeof content !== "object" || Array.isArray(content)) return false;
  return "multipart/form-data" in content;
}

function exampleBody(spec: Spec, op: Operation): Json | undefined {
  const body = op.requestBody;
  if (!body || typeof body !== "object" || Array.isArray(body)) return undefined;
  const content = body.content;
  if (!content || typeof content !== "object" || Array.isArray(content)) return undefined;
  const json = content["application/json"];
  if (!json || typeof json !== "object" || Array.isArray(json)) return undefined;
  if (json.example !== undefined) return json.example as Json;
  const schema = json.schema;
  if (!schema || typeof schema !== "object" || Array.isArray(schema)) return undefined;
  const ref = schema.$ref;
  if (typeof ref !== "string") return undefined;
  const resolved = resolveRef(spec, { $ref: ref });
  return exampleFromSchema(resolved);
}

function exampleFromSchema(schema: Json): Json | undefined {
  if (!schema || typeof schema !== "object" || Array.isArray(schema)) return undefined;
  const properties = schema.properties;
  if (!properties || typeof properties !== "object" || Array.isArray(properties)) return undefined;
  const required = Array.isArray(schema.required) ? schema.required.filter((item): item is string => typeof item === "string") : [];
  const out: { [key: string]: Json } = {};
  for (const key of required) {
    const prop = properties[key];
    if (prop && typeof prop === "object" && !Array.isArray(prop) && prop.type === "string") out[key] = "…";
  }
  return Object.keys(out).length ? out : undefined;
}

function curlSample(op: Operation, url: string, body: Json | undefined, multipart: boolean, manager: boolean): string {
  if (multipart) {
    return [
      `curl -sS -X POST ${url} \\`,
      `  -H "authorization: Bearer $POSTNEWSROOM_API_KEY" \\`,
      `  -F "file=@./photo.png" \\`,
      `  -F "alt=The new bag, on the counter"`,
    ].join("\n");
  }
  const lines: string[] = [];
  if (manager) {
    lines.push("# Owner or admin session. An API key is rejected.");
    lines.push("# Sign in first and reuse the cookie jar. CSRF_TOKEN is the nr_csrf cookie.");
  }
  const headers = [`-H "content-type: application/json"`];
  if (manager) {
    headers.unshift(`-b cookies.txt -c cookies.txt`);
    if (op.method !== "get") headers.push(`-H "x-csrf-token: $CSRF_TOKEN"`);
  } else if (op.auth !== "public") {
    headers.unshift(`-H "authorization: Bearer $POSTNEWSROOM_API_KEY"`);
  }
  if (op.method === "get" || op.method === "delete") headers.splice(headers.indexOf(`-H "content-type: application/json"`), 1);
  const method = op.method === "get" ? "" : `-X ${op.method.toUpperCase()} `;
  const data = body !== undefined && op.method !== "get" ? ` \\\n  -d '${JSON.stringify(body)}'` : "";
  const headerBlock = headers.length ? ` \\\n  ${headers.join(" \\\n  ")}` : "";
  lines.push(`curl -sS ${method}${url}${headerBlock}${data}`);
  return lines.join("\n");
}

function tsSample(op: Operation, url: string, body: Json | undefined, multipart: boolean, manager: boolean): string {
  if (manager) {
    return `// This route requires an owner or admin session cookie and, on writes,\n// an x-csrf-token header equal to the nr_csrf cookie.\n// An API key cannot call it.`;
  }
  if (multipart) {
    return `const body = new FormData();\nbody.set("file", file);\nbody.set("alt", "The new bag, on the counter");\n\nconst response = await fetch("${url}", {\n  method: "POST",\n  headers: { authorization: \`Bearer \${apiKey}\` },\n  body,\n});\nconst data = await response.json();`;
  }
  const init = [`method: "${op.method.toUpperCase()}"`];
  const headers: string[] = [];
  if (op.auth !== "public") headers.push(`authorization: \`Bearer \${apiKey}\``);
  if (body !== undefined && op.method !== "get") {
    headers.push(`"content-type": "application/json"`);
    init.push(`body: JSON.stringify(${JSON.stringify(body, null, 2).replace(/\n/g, "\n  ")})`);
  }
  if (headers.length) init.push(`headers: { ${headers.join(", ")} }`);
  return `const response = await fetch("${url}", {\n  ${init.join(",\n  ")},\n});\nif (!response.ok) {\n  const data = await response.json();\n  throw new Error(data.error?.message ?? response.statusText);\n}\nconst data = await response.json();`;
}

function pySample(op: Operation, url: string, body: Json | undefined, multipart: boolean, manager: boolean): string {
  if (manager) {
    return `# This route requires an owner or admin session cookie and, on writes,\n# an x-csrf-token header equal to the nr_csrf cookie.\n# An API key cannot call it.`;
  }
  if (multipart) {
    return `# Multipart upload. The curl sample is the one-liner for this route.`;
  }
  const lines = ["import json", "import os", "import urllib.request", ""];
  lines.push(`request = urllib.request.Request(${JSON.stringify(url)}, method=${JSON.stringify(op.method.toUpperCase())})`);
  if (op.auth !== "public") lines.push(`request.add_header("authorization", "Bearer " + os.environ["POSTNEWSROOM_API_KEY"])`);
  if (body !== undefined && op.method !== "get") {
    lines.push(`payload = json.dumps(${JSON.stringify(body)}).encode()`);
    lines.push(`request.add_header("content-type", "application/json")`);
    lines.push(`request.data = payload`);
  }
  lines.push("with urllib.request.urlopen(request) as response:");
  lines.push("    data = json.load(response)");
  return lines.join("\n");
}

function cliSample(op: Operation): string {
  if (!op.cli) {
    return `# The postnewsroom CLI does not wrap this call.\n# Commands: brands, accounts, posts, posts:create, status, approvals, media, agent, analytics.`;
  }
  const lines = [`POSTNEWSROOM_URL=${SERVER} POSTNEWSROOM_API_KEY=nr_... pnpm cli ${op.cli}`];
  if (op.cli.startsWith("media")) {
    lines.unshift("# media calls upload_media with mime application/octet-stream.");
    lines.splice(1, 0, "# The tool accepts image/jpeg, image/png, image/webp, image/gif, video/mp4, or text/plain.");
    lines.splice(2, 0, "# A PNG sent as application/octet-stream is rejected. Use POST /v1/media for files.");
  }
  if (op.cli.startsWith("posts:create")) {
    lines.push("# posts:create sends brandId, body, and an optional title. It does not send accountIds, scheduledAt, or clientKey.");
  }
  return lines.join("\n");
}

export function endpointMarkdown(spec: Spec, op: Operation): string {
  const samples = samplesFor(spec, op);
  return [
    `# ${op.method.toUpperCase()} ${op.path}`,
    "",
    op.summary,
    "",
    op.description,
    "",
    "## Code samples",
    "",
    "### curl",
    "",
    "```bash",
    samples.curl,
    "```",
    "",
    "### TypeScript",
    "",
    "```ts",
    samples.typescript,
    "```",
    "",
    "### Python",
    "",
    "```python",
    samples.python,
    "```",
    "",
    "### CLI",
    "",
    "```bash",
    samples.cli,
    "```",
    "",
  ].join("\n");
}
