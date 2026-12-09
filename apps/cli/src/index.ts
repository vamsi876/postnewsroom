import { product } from "@postnewsroom/shared";

const base = (process.env.POSTNEWSROOM_URL ?? "http://127.0.0.1:4000").replace(/\/$/, "");
const key = process.env.POSTNEWSROOM_API_KEY ?? "";

async function api(path: string, init?: RequestInit) {
  const headers = new Headers(init?.headers);
  headers.set("authorization", `Bearer ${key}`);
  if (init?.body && !(init.body instanceof FormData)) headers.set("content-type", "application/json");
  const response = await fetch(`${base}${path}`, { ...init, headers });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (!response.ok) {
    const message = data?.error?.message ?? response.statusText;
    throw new Error(message);
  }
  return data;
}

function usage(): void {
  console.log(`${product.name} CLI

  brands
  accounts
  posts
  posts:create --brand <id> --body "text"
  status <postId>
  approvals
  media <file>
  agent <key> --brand <id> --idea "text"
  analytics --brand <id>

Env: POSTNEWSROOM_URL, POSTNEWSROOM_API_KEY
The display name comes from packages/shared/src/product.ts.`);
}

const [command, ...rest] = process.argv.slice(2);
const flag = (name: string) => {
  const index = rest.indexOf(name);
  return index >= 0 ? rest[index + 1] : undefined;
};

try {
  if (!command || command === "help") usage();
  else if (!key) throw new Error("Set POSTNEWSROOM_API_KEY.");
  else if (command === "brands") console.log(JSON.stringify(await api("/v1/brands"), null, 2));
  else if (command === "accounts") console.log(JSON.stringify(await api("/v1/accounts"), null, 2));
  else if (command === "posts") console.log(JSON.stringify(await api("/v1/posts"), null, 2));
  else if (command === "posts:create") {
    const created = await api("/v1/posts", {
      method: "POST",
      body: JSON.stringify({ brandId: flag("--brand"), body: flag("--body"), title: flag("--title") ?? "" }),
    });
    console.log(JSON.stringify(created, null, 2));
  } else if (command === "status") {
    console.log(JSON.stringify(await api(`/v1/posts/${rest[0]}`), null, 2));
  } else if (command === "approvals") console.log(JSON.stringify(await api("/v1/approvals"), null, 2));
  else if (command === "media") {
    const { readFile } = await import("node:fs/promises");
    const file = rest[0];
    if (!file) throw new Error("Pass a file path.");
    const bytes = await readFile(file);
    const uploaded = await api("/mcp", {
      method: "POST",
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: {
          name: "upload_media",
          arguments: {
            filename: file.split("/").pop(),
            mime: "application/octet-stream",
            data_base64: bytes.toString("base64"),
          },
        },
      }),
    });
    console.log(JSON.stringify(uploaded, null, 2));
  } else if (command === "agent") {
    const run = await api(`/v1/agents/${rest[0]}/run`, {
      method: "POST",
      body: JSON.stringify({ brandId: flag("--brand"), payload: { idea: flag("--idea"), goal: flag("--goal") } }),
    });
    console.log(JSON.stringify(run, null, 2));
  } else if (command === "analytics") {
    console.log(JSON.stringify(await api(`/v1/analytics?brandId=${flag("--brand") ?? ""}`), null, 2));
  } else usage();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
