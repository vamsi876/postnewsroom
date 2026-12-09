import { createHmac } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@postnewsroom/db";
import { demoCreateCount, publishDue, resetDemoLedger } from "@postnewsroom/server";
import { createApp } from "../src/app";

const app = createApp();

function cookiesOf(response: Response): string {
  return response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");
}

function csrfOf(cookieHeader: string): string {
  return cookieHeader.match(/nr_csrf=([^;]+)/)?.[1] ?? "";
}

async function json(path: string, init: RequestInit & { cookie?: string } = {}) {
  const headers = new Headers(init.headers);
  if (init.cookie) {
    headers.set("cookie", init.cookie);
    const token = csrfOf(init.cookie);
    if (token && init.method && init.method !== "GET") headers.set("x-csrf-token", token);
  }
  if (init.body && !headers.has("content-type")) headers.set("content-type", "application/json");
  const response = await app.request(path, { ...init, headers });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  return { response, data, cookie: cookiesOf(response) || init.cookie || "" };
}

describe("newsroom flow", () => {
  const email = `editor_${Date.now()}@example.com`;
  let cookie = "";
  let brandId = "";
  let accountId = "";
  let postId = "";

  beforeAll(async () => {
    resetDemoLedger();
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("rejects a registration that fails validation", async () => {
    const bad = await json("/v1/auth/register", { method: "POST", body: JSON.stringify({ email: "not-an-email", name: "", password: "short" }) });
    expect(bad.response.status).toBe(400);
    expect(bad.data.error.code).toBe("VALIDATION");
  });

  it("registers, requires CSRF, and opens a brand", async () => {
    const registered = await json("/v1/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, name: "Editor Quinn", password: "correct-horse" }),
    });
    expect(registered.response.status).toBe(200);
    cookie = registered.cookie;
    expect(cookie).toContain("nr_session");
    const blocked = await app.request("/v1/brands", {
      method: "POST",
      headers: { cookie, "content-type": "application/json" },
      body: JSON.stringify({ name: "No token" }),
    });
    expect(blocked.status).toBe(403);
    const brand = await json("/v1/brands", { method: "POST", cookie, body: JSON.stringify({ name: "City Desk", timezone: "UTC" }) });
    expect(brand.response.status).toBe(200);
    brandId = brand.data.id;
  });

  it("publishes a demo post once and keeps the permalink", async () => {
    const account = await json("/v1/accounts", {
      method: "POST",
      cookie,
      body: JSON.stringify({ brandId, provider: "bluesky", demo: true, handle: "city.demo" }),
    });
    expect(account.response.status).toBe(201);
    accountId = account.data.id;
    const post = await json("/v1/posts", {
      method: "POST",
      cookie,
      body: JSON.stringify({
        brandId,
        title: "Late wire",
        body: "The evening edition is one sentence and a fact.",
        accountIds: [accountId],
        scheduledAt: new Date(Date.now() - 60_000).toISOString(),
      }),
    });
    postId = post.data.id;
    const submitted = await json(`/v1/posts/${postId}/submit`, { method: "POST", cookie });
    expect(submitted.response.status).toBe(200);
    const edited = await json(`/v1/posts/${postId}`, {
      method: "PATCH",
      cookie,
      body: JSON.stringify({ body: "The evening edition names the street, not the slogan." }),
    });
    expect(edited.response.status).toBe(200);
    const stale = await prisma.approval.findFirst({ where: { postId, status: "INVALIDATED" } });
    expect(stale).toBeTruthy();
    const again = await json(`/v1/posts/${postId}/submit`, { method: "POST", cookie });
    const approved = await json(`/v1/approvals/${again.data.id}`, {
      method: "POST",
      cookie,
      body: JSON.stringify({ decision: "approve" }),
    });
    expect(approved.response.status).toBe(200);
    await publishDue(new Date());
    const fresh = await prisma.post.findUnique({ where: { id: postId }, include: { targets: true } });
    expect(fresh?.status).toBe("PUBLISHED");
    expect(fresh?.targets[0]?.permalink).toMatch(/^https:\/\/demo\.social\/bluesky\//);
    const key = fresh?.targets[0]?.idempotencyKey ?? "";
    expect(demoCreateCount(key)).toBe(1);
    await publishDue(new Date());
    expect(demoCreateCount(key)).toBe(1);
  });

  it("refuses a second create after an ambiguous attempt", async () => {
    const target = await prisma.postTarget.findFirst({ where: { postId } });
    await prisma.postTarget.update({
      where: { id: target!.id },
      data: { status: "QUEUED", externalId: "", permalink: "", createStartedAt: new Date() },
    });
    await prisma.post.update({ where: { id: postId }, data: { status: "SCHEDULED", scheduledAt: new Date(Date.now() - 1000) } });
    await publishDue(new Date());
    const after = await prisma.postTarget.findFirst({ where: { postId } });
    expect(after?.status === "PUBLISHED" || after?.status === "NEEDS_ATTENTION").toBe(true);
    expect(demoCreateCount(after!.idempotencyKey)).toBe(1);
  });

  it("keeps a draft key from scheduling", async () => {
    const minted = await json("/v1/api-keys", {
      method: "POST",
      cookie,
      body: JSON.stringify({ name: "writer", scopes: ["read", "draft"] }),
    });
    expect(minted.data.token.startsWith("nr_")).toBe(true);
    const denied = await app.request("/v1/posts", {
      method: "POST",
      headers: { authorization: `Bearer ${minted.data.token}`, "content-type": "application/json" },
      body: JSON.stringify({ brandId, body: "A draft from an agent.", title: "Wire" }),
    });
    expect(denied.status).toBe(201);
    const created = (await denied.json()) as { id: string };
    const scheduled = await app.request(`/v1/posts/${created.id}/schedule`, {
      method: "POST",
      headers: { authorization: `Bearer ${minted.data.token}`, "content-type": "application/json" },
      body: JSON.stringify({ scheduledAt: new Date(Date.now() + 3600_000).toISOString() }),
    });
    expect(scheduled.status).toBe(403);
  });

  it("speaks MCP and uploads media", async () => {
    const minted = await json("/v1/api-keys", {
      method: "POST",
      cookie,
      body: JSON.stringify({ name: "mcp", scopes: ["read", "draft", "schedule"] }),
    });
    const listed = await app.request("/mcp", {
      method: "POST",
      headers: { authorization: `Bearer ${minted.data.token}`, "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });
    const tools = (await listed.json()) as { result: { tools: { name: string }[] } };
    const names = tools.result.tools.map((tool) => tool.name);
    expect(names).toContain("upload_media");
    expect(names).toContain("get_post_status");
    const uploaded = await app.request("/mcp", {
      method: "POST",
      headers: { authorization: `Bearer ${minted.data.token}`, "content-type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: {
          name: "upload_media",
          arguments: { filename: "cup.txt", mime: "text/plain", data_base64: Buffer.from("northwind").toString("base64") },
        },
      }),
    });
    expect(uploaded.status).toBe(200);
    const body = (await uploaded.json()) as { result: { content: { text: string }[] } };
    expect(body.result.content[0]?.text).toContain("cup.txt");
  });

  it("signs a webhook for a published post", async () => {
    const hook = await json("/v1/webhooks", {
      method: "POST",
      cookie,
      body: JSON.stringify({ url: "http://127.0.0.1:9/hook", events: ["post.published"] }),
    });
    expect(hook.response.status).toBe(201);
    const secret = hook.data.secret as string;
    await prisma.webhookDelivery.create({
      data: {
        id: `whd_${Date.now()}`,
        endpointId: hook.data.id,
        event: "post.published",
        payload: { event: "post.published", postId },
        status: "PENDING",
      },
    });
    let signed = "";
    const original = global.fetch;
    global.fetch = (async (_url: string, init?: RequestInit) => {
      signed = new Headers(init?.headers).get("x-hub-signature-256") ?? "";
      return new Response("ok", { status: 200 });
    }) as typeof fetch;
    const { deliverPendingWebhooks } = await import("@postnewsroom/server");
    await deliverPendingWebhooks(global.fetch);
    global.fetch = original;
    const expected = `sha256=${createHmac("sha256", secret).update(JSON.stringify({ event: "post.published", postId })).digest("hex")}`;
    expect(signed).toBe(expected);
  });

  it("runs the writer into the queue", async () => {
    const run = await json("/v1/agents/creator/run", {
      method: "POST",
      cookie,
      body: JSON.stringify({ brandId, payload: { idea: "Name the Guji lot and stop." } }),
    });
    expect(run.response.status).toBe(200);
    expect(run.data.status).toBe("SUCCEEDED");
    const output = run.data.output as { postId?: string };
    expect(output.postId).toBeTruthy();
    const approval = await prisma.approval.findFirst({ where: { postId: output.postId, status: "PENDING" } });
    expect(approval?.contentHash).toBeTruthy();
  });
});
