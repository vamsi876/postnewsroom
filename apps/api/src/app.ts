import { readFile } from "node:fs/promises";
import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { prisma } from "@postnewsroom/db";
import {
  DomainError,
  addMember,
  addReplyDraft,
  analyticsCsv,
  analyticsOverview,
  analyticsPdf,
  checkConnections,
  connectAccount,
  createApiKey,
  createBrand,
  createClientLink,
  createPost,
  createWebhook,
  decideApproval,
  decidePublicApproval,
  deliverPendingWebhooks,
  getPost,
  listAccounts,
  listApiKeys,
  listApprovals,
  listBrands,
  listInbox,
  listMembers,
  listPosts,
  listRoster,
  listWebhooks,
  loginDemo,
  loginUser,
  logoutToken,
  rateHit,
  RateLimitUnavailable,
  csrfMatches,
  requireManager,
  readPublicApproval,
  readMediaGrant,
  registerUser,
  retryTarget,
  revokeApiKey,
  runAgent,
  saveCustomAgent,
  saveMedia,
  schedulePost,
  sendReply,
  submitPost,
  updateBrand,
  updateGuardrail,
  updateLlm,
  updatePost,
  userFromApiKey,
  requireScope,
  userFromToken,
  usingDevEncryptionKey,
  type Actor,
} from "@postnewsroom/server";
import {
  canDecideApproval,
  product,
  providers,
  scopesForRole,
  type Role,
  type Scope,
} from "@postnewsroom/shared";
import {
  accountSchema,
  apiKeySchema,
  brandCreateSchema,
  brandPatchSchema,
  customAgentSchema,
  decisionSchema,
  guardrailSchema,
  linkSchema,
  listQuerySchema,
  llmSchema,
  loginSchema,
  memberSchema,
  parse,
  postCreateSchema,
  postPatchSchema,
  registerSchema,
  replySchema,
  runAgentSchema,
  scheduleSchema,
  tokenSchema,
  webhookSchema,
} from "./schemas";
import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import type { ZodType } from "zod";
import { handleMcp, mcpToolNames } from "./mcp";
import { assertInsideMediaRoot, assertMediaBytes } from "@postnewsroom/server";

type Vars = {
  actor: Actor | null;
  userId: string;
  workspaceId: string;
  authKind: "session" | "key" | "none";
};

export const apiPaths = [
  "/health",
  "/openapi.json",
  "/docs",
  "/mcp",
  "/v1/meta",
  "/v1/auth/register",
  "/v1/auth/login",
  "/v1/auth/demo",
  "/v1/auth/logout",
  "/v1/auth/me",
  "/v1/brands",
  "/v1/accounts",
  "/v1/accounts/health",
  "/v1/posts",
  "/v1/posts/:id",
  "/v1/posts/:id/submit",
  "/v1/posts/:id/schedule",
  "/v1/posts/:id/retry",
  "/v1/posts/:id/link",
  "/v1/approvals",
  "/v1/approvals/:id",
  "/v1/inbox",
  "/v1/inbox/:id/reply",
  "/v1/inbox/:id/send",
  "/v1/media",
  "/v1/media/:id/raw",
  "/v1/agents",
  "/v1/agents/custom",
  "/v1/agents/:key/run",
  "/v1/agent-runs",
  "/v1/agent-runs/:id",
  "/v1/analytics",
  "/v1/analytics/report.csv",
  "/v1/analytics/report.pdf",
  "/v1/audit",
  "/v1/notifications",
  "/v1/guardrails",
  "/v1/llm",
  "/v1/api-keys",
  "/v1/api-keys/:id",
  "/v1/webhooks",
  "/v1/members",
  "/v1/public/approvals/:token",
  "/v1/public/media/:token",
] as const;

export function createApp() {
  const app = new Hono<{ Variables: Vars }>();

  app.onError((error, c) => {
    if (error instanceof DomainError) {
      return c.json({ error: { code: error.code, message: error.message } }, error.status as 400);
    }
    const name = error instanceof Error ? error.name : "Error";
    console.error(JSON.stringify({ code: "INTERNAL", name }));
    return c.json({ error: { code: "INTERNAL", message: "Something went wrong. Reload and try again." } }, 500);
  });

  app.use("*", async (c, next) => {
    const path = c.req.path;
    const maxBytes = path === "/mcp" || path === "/v1/media" ? 12_000_000 : 1_000_000;
    const advertised = Number(c.req.header("content-length") ?? "0");
    if (Number.isFinite(advertised) && advertised > maxBytes) {
      return c.json({ error: { code: "VALIDATION", message: "That request is too large." } }, 413);
    }
    const ip = clientIp(c.req.header("x-forwarded-for"));
    if (path === "/v1/auth/login" || path === "/v1/auth/register" || path === "/v1/auth/demo") {
      const hit = await limitOrPause(c, `auth:${ip}`, 30);
      if (hit) return hit;
    }
    const header = c.req.header("authorization") ?? "";
    const bearer = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
    let actor: Actor | null = null;
    let userId = "";
    let authKind: Vars["authKind"] = "none";
    let csrfHash = "";
    if (bearer.startsWith("nr_")) {
      const key = await userFromApiKey(bearer);
      if (!key) return c.json({ error: { code: "AUTH", message: "That API key is not valid." } }, 401);
      actor = { type: "api_key", id: key.userId, scopes: key.scopes, ip };
      userId = key.userId;
      authKind = "key";
      c.set("workspaceId", key.workspaceId);
    } else {
      const token = getCookie(c, "nr_session");
      if (token) {
        const session = await userFromToken(token);
        if (session) {
          const user = session.user;
          userId = user.id;
          authKind = "session";
          csrfHash = session.csrfHash;
          const memberships = user.memberships;
          const requested = c.req.header("x-workspace-id") || "";
          const membership = memberships.find((item) => item.workspaceId === requested) ?? memberships[0];
          const role = (membership?.role ?? "VIEWER") as Role;
          actor = { type: "user", id: user.id, scopes: scopesForRole(role), role, ip };
          if (membership) c.set("workspaceId", membership.workspaceId);
        }
      }
    }
    c.set("actor", actor);
    c.set("userId", userId);
    c.set("authKind", authKind);
    if (!c.get("workspaceId")) c.set("workspaceId", "");
    if (path === "/mcp" && authKind !== "key") {
      return c.json({ error: { code: "AUTH", message: "MCP needs an API key." } }, 401);
    }
    const mutating = !["GET", "HEAD", "OPTIONS"].includes(c.req.method);
    const csrfFree =
      path.startsWith("/v1/auth/") ||
      path.startsWith("/v1/public/") ||
      path === "/health";
    if (mutating && authKind === "session" && !csrfFree) {
      const cookie = getCookie(c, "nr_csrf") ?? "";
      const sent = c.req.header("x-csrf-token") ?? "";
      if (!csrfMatches(cookie, sent, csrfHash)) {
        return c.json({ error: { code: "CSRF", message: "Reload the page, then try that again." } }, 403);
      }
    }
    if (actor) {
      const hit = await limitOrPause(c, `api:${actor.id}`, 300);
      if (hit) return hit;
    }
    c.header("x-content-type-options", "nosniff");
    c.header("referrer-policy", "no-referrer");
    c.header("x-frame-options", "DENY");
    await next();
  });

  app.get("/health", (c) =>
    c.json({
      ok: true,
      name: product.name,
      version: product.version,
      devEncryptionKey: usingDevEncryptionKey(),
    }),
  );

  app.get("/v1/meta", (c) =>
    c.json({
      name: product.name,
      slug: product.slug,
      tagline: product.tagline,
      pitch: product.pitch,
      version: product.version,
      providers,
      mcpTools: mcpToolNames,
    }),
  );

  app.get("/openapi.json", (c) => c.json(openApi()));
  app.get("/docs", (c) =>
    c.html(`<!doctype html><html><head><meta charset="utf-8"><title>${product.name} API</title>
      <style>body{font:15px/1.5 ui-sans-serif,sans-serif;margin:2rem auto;max-width:46rem;color:#1c1712} code{background:#f4efe6;padding:0 .3rem}</style></head>
      <body><h1>${product.name} API</h1><p>OpenAPI document: <a href="/openapi.json">/openapi.json</a>.</p>
      <p>Send <code>Authorization: Bearer nr_…</code> or a session cookie. Cookie mutations also send <code>x-csrf-token</code>.</p>
      <ul>${apiPaths.map((path) => `<li><code>${path}</code></li>`).join("")}</ul></body></html>`),
  );

  app.post("/mcp", async (c) => {
    if (c.get("authKind") !== "key") return c.json({ error: { code: "AUTH", message: "MCP needs an API key." } }, 401);
    const actor = c.get("actor");
    if (!actor) return c.json({ error: { code: "AUTH", message: "MCP needs an API key." } }, 401);
    return handleMcp(c.req.raw, actor, c.get("workspaceId"));
  });

  app.post("/v1/auth/register", async (c) => {
    const body = await readBody(c, registerSchema);
    await limitEmail(body.email);
    const result = await registerUser(body);
    setSession(c, result.session);
    return c.json({ user: result.user, workspace: result.workspace });
  });

  app.post("/v1/auth/login", async (c) => {
    const body = await readBody(c, loginSchema);
    await limitEmail(body.email);
    const result = await loginUser(body.email, body.password);
    setSession(c, result.session);
    return c.json({ user: result.user });
  });

  app.post("/v1/auth/demo", async (c) => {
    const result = await loginDemo();
    setSession(c, result.session);
    return c.json({ user: result.user });
  });

  app.post("/v1/auth/logout", async (c) => {
    const token = getCookie(c, "nr_session");
    if (token) await logoutToken(token);
    deleteCookie(c, "nr_session", { path: "/" });
    deleteCookie(c, "nr_csrf", { path: "/" });
    return c.json({ ok: true });
  });

  app.get("/v1/auth/me", async (c) => {
    const actor = mustActor(c);
    const user = await prisma.user.findUnique({
      where: { id: actor.id },
      include: { memberships: { include: { workspace: { include: { brands: true } } } } },
    });
    if (!user) return c.json({ error: { code: "AUTH", message: "Sign in again." } }, 401);
    return c.json({
      user: { id: user.id, email: user.email, name: user.name },
      memberships: user.memberships.map((membership) => ({
        role: membership.role,
        workspace: { id: membership.workspace.id, name: membership.workspace.name, slug: membership.workspace.slug },
        brands: membership.workspace.brands,
      })),
      scopes: actor.scopes,
      role: actor.role ?? null,
    });
  });

  app.get("/v1/brands", async (c) => {
    const { workspaceId } = gate(c, "read");
    return c.json(await listBrands(workspaceId));
  });
  app.post("/v1/brands", async (c) => {
    const { actor, workspaceId } = gate(c, "draft");
    const body = await readBody(c, brandCreateSchema);
    return c.json(await createBrand({ workspaceId, actor, ...body, voice: normalizeVoice(body.voice) }));
  });
  app.patch("/v1/brands/:id", async (c) => {
    const { actor, workspaceId } = gate(c, "draft");
    const body = await readBody(c, brandPatchSchema);
    return c.json(await updateBrand(workspaceId, c.req.param("id"), actor, { ...body, voice: normalizeVoice(body.voice) }));
  });

  app.get("/v1/accounts", async (c) => {
    const { workspaceId } = gate(c, "read");
    const query = readQuery(c);
    return c.json(await listAccounts(workspaceId, query.brandId));
  });
  app.post("/v1/accounts", async (c) => {
    const { actor, workspaceId } = gate(c, "draft");
    const body = await readBody(c, accountSchema);
    return c.json(await connectAccount({ workspaceId, actor, ...body }), 201);
  });
  app.post("/v1/accounts/health", async (c) => {
    const { actor, workspaceId } = gate(c, "read");
    return c.json(await checkConnections(workspaceId, actor));
  });

  app.get("/v1/posts", async (c) => {
    const { workspaceId } = gate(c, "read");
    return c.json(await listPosts(workspaceId, readQuery(c)));
  });
  app.post("/v1/posts", async (c) => {
    const { actor, workspaceId } = gate(c, "draft");
    const body = await readBody(c, postCreateSchema);
    return c.json(await createPost({ workspaceId, actor, ...body }), 201);
  });
  app.get("/v1/posts/:id", async (c) => {
    const { workspaceId } = gate(c, "read");
    return c.json(await getPost(workspaceId, c.req.param("id")));
  });
  app.patch("/v1/posts/:id", async (c) => {
    const { actor, workspaceId } = gate(c, "draft");
    const body = await readBody(c, postPatchSchema);
    return c.json(await updatePost(workspaceId, c.req.param("id"), actor, body));
  });
  app.post("/v1/posts/:id/submit", async (c) => {
    const { actor, workspaceId } = gate(c, "draft");
    return c.json(await submitPost(workspaceId, c.req.param("id"), actor));
  });
  app.post("/v1/posts/:id/schedule", async (c) => {
    const { actor, workspaceId } = gate(c, "schedule");
    const body = await readBody(c, scheduleSchema);
    return c.json(await schedulePost(workspaceId, c.req.param("id"), actor, body.scheduledAt));
  });
  app.post("/v1/posts/:id/retry", async (c) => {
    const { actor, workspaceId } = gate(c, "publish");
    const post = await getPost(workspaceId, c.req.param("id"));
    const results = [];
    for (const target of post.targets) {
      if (target.status === "NEEDS_ATTENTION" || target.status === "QUEUED") {
        results.push(await retryTarget(target.id, actor));
      }
    }
    return c.json({ results });
  });
  app.post("/v1/posts/:id/link", async (c) => {
    const { actor, workspaceId } = gate(c, "draft");
    const body = await readBody(c, linkSchema);
    return c.json(await createClientLink(workspaceId, c.req.param("id"), actor, body.label ?? "Client", body.email));
  });

  app.get("/v1/approvals", async (c) => {
    const { actor, workspaceId } = gate(c, "read");
    return c.json(await listApprovals(workspaceId, readQuery(c).status, actor));
  });
  app.post("/v1/approvals/:id", async (c) => {
    const { actor, workspaceId } = gate(c, "read");
    if (actor.type === "user" && (!actor.role || !canDecideApproval(actor.role as Role))) {
      throw new DomainError("FORBIDDEN", "Your role cannot decide approvals.", 403);
    }
    const body = await readBody(c, decisionSchema);
    return c.json(
      await decideApproval({
        workspaceId,
        approvalId: c.req.param("id"),
        actor,
        decision: body.decision,
        scheduledAt: body.scheduledAt,
      }),
    );
  });

  app.get("/v1/public/media/:token", async (c) => {
    const grant = await readMediaGrant(c.req.param("token"));
    if (!grant) return c.json({ error: { code: "NOT_FOUND", message: "This file link has expired." } }, 404);
    const bytes = await readFile(assertInsideMediaRoot(grant.path));
    const inline = grant.mime.startsWith("image/") || grant.mime.startsWith("video/");
    return c.body(bytes, 200, {
      "content-type": grant.mime,
      "content-disposition": inline ? "inline" : "attachment",
      "x-content-type-options": "nosniff",
      "cache-control": "private, max-age=60",
    });
  });
  app.get("/v1/public/approvals/:token", async (c) => c.json(await readPublicApproval(parse(tokenSchema, c.req.param("token")))));
  app.post("/v1/public/approvals/:token", async (c) => {
    const body = await readBody(c, decisionSchema);
    return c.json(await decidePublicApproval(parse(tokenSchema, c.req.param("token")), body.decision));
  });

  app.get("/v1/inbox", async (c) => {
    const { workspaceId } = gate(c, "read");
    return c.json(await listInbox(workspaceId, readQuery(c).brandId));
  });
  app.post("/v1/inbox/:id/reply", async (c) => {
    const { actor, workspaceId } = gate(c, "reply");
    const body = await readBody(c, replySchema);
    return c.json(await addReplyDraft({ workspaceId, actor, threadId: c.req.param("id"), body: body.body, queue: body.queue !== false }));
  });
  app.post("/v1/inbox/:id/send", async (c) => {
    const { actor, workspaceId } = gate(c, "reply");
    return c.json(await sendReply(workspaceId, c.req.param("id"), actor));
  });

  app.post("/v1/media", async (c) => {
    const { actor, workspaceId } = gate(c, "draft");
    const body = await c.req.parseBody();
    const file = body.file;
    if (!(file instanceof File)) throw new DomainError("VALIDATION", "Attach a file.", 400);
    const bytes = Buffer.from(await file.arrayBuffer());
    assertMediaBytes(file.type || "application/octet-stream", bytes);
    const saved = await saveMedia({
      workspaceId,
      filename: file.name,
      mime: file.type || "application/octet-stream",
      bytes,
      alt: typeof body.alt === "string" ? body.alt.slice(0, 300) : "",
      actor,
    });
    return c.json(saved, 201);
  });
  app.get("/v1/media/:id/raw", async (c) => {
    const { workspaceId } = gate(c, "read");
    const media = await prisma.mediaAsset.findFirst({ where: { id: c.req.param("id"), workspaceId } });
    if (!media) return c.json({ error: { code: "NOT_FOUND", message: "File not found." } }, 404);
    const stream = createReadStream(assertInsideMediaRoot(media.path));
    const disposition = media.mime.startsWith("text/") ? "attachment" : "inline";
    return new Response(Readable.toWeb(stream) as ReadableStream, {
      headers: {
        "content-type": media.mime,
        "x-content-type-options": "nosniff",
        "content-disposition": `${disposition}; filename="${media.filename.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80)}"`,
      },
    });
  });

  app.get("/v1/agents", async (c) => {
    const { workspaceId } = gate(c, "read");
    return c.json(await listRoster(workspaceId));
  });
  app.post("/v1/agents/custom", async (c) => {
    const { actor, workspaceId } = gateSettings(c);
    const body = await readBody(c, customAgentSchema);
    return c.json(
      await saveCustomAgent({
        workspaceId,
        actor,
        name: body.name,
        systemPrompt: body.systemPrompt ?? "",
        tools: body.tools ?? [],
        scopes: body.scopes ?? [],
        autonomy: body.autonomy ?? "approve_to_publish",
        triggerType: body.triggerType,
        cron: body.cron,
        brandId: body.brandId,
      }),
      201,
    );
  });
  app.post("/v1/agents/:key/run", async (c) => {
    const { actor, workspaceId } = gate(c, "read");
    const body = await readBody(c, runAgentSchema);
    const payload = body.payload ?? { idea: body.idea, goal: body.goal };
    return c.json(
      await runAgent({
        workspaceId,
        actor,
        agentKey: c.req.param("key"),
        brandId: body.brandId,
        payload,
        autonomy: body.autonomy,
      }),
    );
  });
  app.get("/v1/agent-runs", async (c) => {
    const { workspaceId } = gate(c, "read");
    return c.json(await prisma.agentRun.findMany({ where: { workspaceId }, orderBy: { startedAt: "desc" }, take: 40, include: { steps: false } }));
  });
  app.get("/v1/agent-runs/:id", async (c) => {
    const { workspaceId } = gate(c, "read");
    const run = await prisma.agentRun.findFirst({
      where: { id: c.req.param("id"), workspaceId },
      include: { steps: { orderBy: { index: "asc" } } },
    });
    if (!run) return c.json({ error: { code: "NOT_FOUND", message: "Run not found." } }, 404);
    return c.json(run);
  });

  app.get("/v1/analytics", async (c) => {
    const { workspaceId } = gate(c, "read");
    const query = readQuery(c);
    if (!query.brandId) throw new DomainError("VALIDATION", "brandId: Required", 400);
    const to = query.to ? new Date(query.to) : new Date();
    const from = query.from ? new Date(query.from) : new Date(to.getTime() - 30 * 86400000);
    return c.json(await analyticsOverview(workspaceId, query.brandId, from, to));
  });
  app.get("/v1/analytics/report.csv", async (c) => {
    const { workspaceId } = gate(c, "read");
    const query = readQuery(c);
    if (!query.brandId) throw new DomainError("VALIDATION", "brandId: Required", 400);
    const overview = await analyticsOverview(workspaceId, query.brandId, new Date(Date.now() - 30 * 86400000), new Date());
    const brand = await prisma.brand.findFirst({ where: { id: query.brandId, workspaceId } });
    return c.body(analyticsCsv(overview, brand?.name ?? "Brand"), 200, { "content-type": "text/csv" });
  });
  app.get("/v1/analytics/report.pdf", async (c) => {
    const { workspaceId } = gate(c, "read");
    const query = readQuery(c);
    if (!query.brandId) throw new DomainError("VALIDATION", "brandId: Required", 400);
    const overview = await analyticsOverview(workspaceId, query.brandId, new Date(Date.now() - 30 * 86400000), new Date());
    const brand = await prisma.brand.findFirst({ where: { id: query.brandId, workspaceId } });
    const pdf = analyticsPdf(overview, brand?.name ?? "Brand");
    return c.body(new Uint8Array(pdf), 200, { "content-type": "application/pdf" });
  });

  app.get("/v1/audit", async (c) => {
    const { workspaceId } = gate(c, "read");
    return c.json(await prisma.auditLog.findMany({ where: { workspaceId }, orderBy: { createdAt: "desc" }, take: 200 }));
  });
  app.get("/v1/notifications", async (c) => {
    const actor = mustActor(c);
    return c.json(await prisma.notification.findMany({ where: { userId: actor.id }, orderBy: { createdAt: "desc" }, take: 40 }));
  });
  app.post("/v1/notifications/:id/read", async (c) => {
    const actor = mustActor(c);
    await prisma.notification.updateMany({ where: { id: c.req.param("id"), userId: actor.id }, data: { readAt: new Date() } });
    return c.json({ ok: true });
  });

  app.get("/v1/guardrails", async (c) => {
    const { workspaceId } = gate(c, "read");
    return c.json(await prisma.guardrail.findUnique({ where: { workspaceId } }));
  });
  app.put("/v1/guardrails", async (c) => {
    const { actor, workspaceId } = gateSettings(c);
    return c.json(await updateGuardrail(workspaceId, actor, await readBody(c, guardrailSchema)));
  });
  app.get("/v1/llm", async (c) => {
    const { workspaceId } = gate(c, "read");
    const row = await prisma.llmConfig.findUnique({ where: { workspaceId } });
    return c.json(row ? { provider: row.provider, model: row.model, baseUrl: row.baseUrl, hasKey: Boolean(row.apiKeyEnc) } : { provider: "demo", hasKey: false });
  });
  app.put("/v1/llm", async (c) => {
    const { actor, workspaceId } = gateSettings(c);
    return c.json(await updateLlm(workspaceId, actor, await readBody(c, llmSchema)));
  });

  app.get("/v1/api-keys", async (c) => {
    const { workspaceId } = gateSettings(c);
    return c.json(await listApiKeys(workspaceId));
  });
  app.post("/v1/api-keys", async (c) => {
    const { actor, workspaceId } = gateSettings(c);
    const body = await readBody(c, apiKeySchema);
    return c.json(await createApiKey(workspaceId, actor, body.name, [...body.scopes]), 201);
  });
  app.delete("/v1/api-keys/:id", async (c) => {
    const { actor, workspaceId } = gateSettings(c);
    await revokeApiKey(workspaceId, c.req.param("id"), actor);
    return c.json({ ok: true });
  });

  app.get("/v1/webhooks", async (c) => {
    const { workspaceId } = gate(c, "read");
    return c.json(await listWebhooks(workspaceId));
  });
  app.post("/v1/webhooks", async (c) => {
    const { actor, workspaceId } = gateSettings(c);
    const body = await readBody(c, webhookSchema);
    return c.json(await createWebhook(workspaceId, actor, body.url, body.events), 201);
  });
  app.post("/v1/webhooks/deliver", async (c) => {
    const { workspaceId } = gateSettings(c);
    return c.json({ delivered: await deliverPendingWebhooks(fetch, workspaceId) });
  });

  app.get("/v1/members", async (c) => {
    const { actor, workspaceId } = gate(c, "read");
    const rows = await listMembers(workspaceId);
    const visible = actor.role === "CLIENT" || actor.role === "VIEWER" ? rows.filter((row) => row.userId === actor.id) : rows;
    return c.json(visible.map((row) => ({ id: row.id, role: row.role, user: { id: row.user.id, email: row.user.email, name: row.user.name } })));
  });
  app.post("/v1/members", async (c) => {
    const { actor, workspaceId } = gateSettings(c);
    const body = await readBody(c, memberSchema);
    return c.json(await addMember(workspaceId, actor, body.email, body.role));
  });

  return app;
}

function mustActor(c: { get: (key: "actor") => Actor | null }): Actor {
  const actor = c.get("actor");
  if (!actor) throw new DomainError("AUTH", "Sign in or send an API key.", 401);
  return actor;
}

function gate(c: {
  get(key: "actor"): Actor | null;
  get(key: "workspaceId"): string;
}, scope: Scope): { actor: Actor; workspaceId: string } {
  const workspaceId = mustWorkspace(c);
  const actor = mustActor(c);
  requireScope(actor, scope);
  return { actor, workspaceId };
}

function gateSettings(c: {
  get(key: "actor"): Actor | null;
  get(key: "workspaceId"): string;
}): { actor: Actor; workspaceId: string } {
  const gated = gate(c, "read");
  requireManager(gated.actor);
  return gated;
}

async function readBody<T>(c: { req: { json: () => Promise<unknown> } }, schema: ZodType<T>): Promise<T> {
  let raw: unknown = {};
  try {
    raw = await c.req.json();
  } catch {
    raw = {};
  }
  return parse(schema, raw);
}

function readQuery(c: { req: { query: (name: string) => string | undefined } }) {
  const value = (name: string) => {
    const found = c.req.query(name);
    return found ? found : undefined;
  };
  return parse(listQuerySchema, { brandId: value("brandId"), from: value("from"), to: value("to"), status: value("status") });
}

function normalizeVoice(voice: {
  tone?: string;
  principles?: string[];
  avoid?: string[];
  exemplars?: string[];
  avgLength?: number;
  learnedSummary?: string;
} | undefined) {
  if (!voice) return undefined;
  return {
    tone: voice.tone ?? "",
    principles: voice.principles ?? [],
    avoid: voice.avoid ?? [],
    exemplars: voice.exemplars ?? [],
    avgLength: voice.avgLength ?? 0,
    learnedSummary: voice.learnedSummary ?? "",
  };
}

function clientIp(header: string | undefined): string {
  if (process.env.TRUST_PROXY === "true" && header) {
    const parts = header.split(",").map((part) => part.trim()).filter(Boolean);
    return parts[parts.length - 1] ?? "local";
  }
  return "local";
}

async function limitEmail(email: string): Promise<void> {
  try {
    const hit = await rateHit(`auth-email:${email.toLowerCase()}`, 8, 60_000);
    if (!hit.ok) throw new DomainError("RATE_LIMIT", "Too many attempts for that email. Wait a minute.", 429);
  } catch (error) {
    if (error instanceof DomainError) throw error;
    throw new DomainError("RATE_LIMIT", "Sign-in is paused because the rate limiter is unreachable. Try again shortly.", 503);
  }
}

async function limitOrPause(
  c: { header: (name: string, value: string) => void; json: (body: unknown, status?: number) => Response },
  key: string,
  limit: number,
): Promise<Response | null> {
  try {
    const hit = await rateHit(key, limit, 60_000);
    c.header("x-ratelimit-remaining", String(hit.remaining));
    if (!hit.ok) {
      return c.json({ error: { code: "RATE_LIMIT", message: "Too many attempts. Wait a minute and try again." } }, 429);
    }
    return null;
  } catch (error) {
    if (error instanceof RateLimitUnavailable) {
      return c.json(
        { error: { code: "RATE_LIMIT", message: "Sign-in is paused because the rate limiter is unreachable. Try again shortly." } },
        503,
      );
    }
    throw error;
  }
}

function mustWorkspace(c: {
  get(key: "actor"): Actor | null;
  get(key: "workspaceId"): string;
}): string {
  mustActor(c);
  const workspaceId = c.get("workspaceId");
  if (!workspaceId) throw new DomainError("WORKSPACE", "Choose a workspace.", 400);
  return workspaceId;
}

function setSession(c: { header: (name: string, value: string) => void }, session: { token: string; csrf: string }) {
  const secure = (process.env.APP_URL ?? "").startsWith("https");
  const maxAge = 30 * 24 * 60 * 60;
  setCookie(c as never, "nr_session", session.token, { httpOnly: true, sameSite: "Lax", path: "/", secure, maxAge });
  setCookie(c as never, "nr_csrf", session.csrf, { httpOnly: false, sameSite: "Lax", path: "/", secure, maxAge });
}

function openApi() {
  return {
    openapi: "3.1.0",
    info: {
      title: `${product.name} API`,
      version: product.version,
      description: `${product.pitch} Cookie sessions use a CSRF header. API keys use Authorization: Bearer nr_… and scopes read, draft, schedule, publish, reply, spend.`,
    },
    paths: Object.fromEntries(apiPaths.filter((path) => path.startsWith("/v1") || path === "/mcp" || path === "/health").map((path) => [path.replace(/:([A-Za-z]+)/g, "{$1}"), { get: { summary: path }, post: { summary: path } }])),
  };
}
