import { timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@postnewsroom/db";
import type { Prisma } from "@postnewsroom/db";
import {
  canDecideApproval,
  canManageWorkspace,
  contentHash,
  isProviderId,
  isRole,
  product,
  providerSpec,
  webhookEvents,
  type Role,
  type Scope,
} from "@postnewsroom/shared";
import { audit } from "./audit";
import { requireScope, type Actor } from "./actor";
import { encryptJson, decryptJson, encryptString, usingDevEncryptionKey } from "./crypto";
import { assertEgressUrl, policyFor } from "./egress";
import { DomainError } from "./errors";
import { id, randomToken, sha256 } from "./ids";
import { assertInsideMediaRoot, assertMediaBytes, mediaRoot } from "./media";
import { notifyAdmins } from "./notify";
import { adapterFor, exchange } from "./providers";
import { simplePdf } from "./pdf";
import { redactForClient } from "./redact";
import { enqueueWebhook } from "./webhooks";
import type { VoiceProfile } from "@postnewsroom/shared";

const DUMMY_PASSWORD_HASH = "$2a$10$HitHjB7vycsRjBM5nUDfOeOPOsK68SRf0aI0jOneNc/OWG3Dbz1VC";

const SESSION_DAYS = 30;

export function slugify(value: string): string {
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  return slug || "desk";
}

export function asVoice(value: unknown): VoiceProfile {
  const raw = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const strings = (input: unknown) => (Array.isArray(input) ? input.filter((item): item is string => typeof item === "string") : []);
  return {
    tone: typeof raw.tone === "string" ? raw.tone : "",
    principles: strings(raw.principles),
    avoid: strings(raw.avoid),
    exemplars: strings(raw.exemplars),
    avgLength: typeof raw.avgLength === "number" ? raw.avgLength : 0,
    learnedSummary: typeof raw.learnedSummary === "string" ? raw.learnedSummary : "",
  };
}

async function issueSession(userId: string) {
  const token = randomToken();
  const csrf = randomToken(16);
  await prisma.session.create({
    data: {
      id: id("ses"),
      userId,
      tokenHash: sha256(token),
      csrfHash: sha256(csrf),
      expiresAt: new Date(Date.now() + SESSION_DAYS * 86400000),
    },
  });
  return { token, csrf };
}

export async function registerUser(input: { email: string; name: string; password: string }) {
  const email = input.email.trim().toLowerCase();
  if (!(await registrationOpen())) throw new DomainError("FORBIDDEN", "Registration is turned off on this server. Ask the owner for an invite.", 403);
  if (!email.includes("@")) throw new DomainError("VALIDATION", "Enter a real email.");
  if (input.password.length < 8) throw new DomainError("VALIDATION", "Use at least 8 characters.");
  const passwordHash = await bcrypt.hash(input.password, 10);
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new DomainError("CONFLICT", "Sign in if you already use this email. Otherwise try a different email.", 409);
  }
  const user = await prisma.user.create({
    data: {
      id: id("usr"),
      email,
      name: input.name.trim() || email,
      passwordHash,
    },
  });
  const workspace = await prisma.workspace.create({
    data: {
      id: id("ws"),
      name: `${user.name}'s studio`,
      slug: `${slugify(user.name)}-${user.id.slice(-6)}`,
      guardrail: {
        create: {
          id: id("grd"),
          bannedTopics: [],
          maxPostsPerDay: 12,
          maxRepliesPerHour: 20,
          dailyBudgetCents: 500,
          quietHoursStart: 21,
          quietHoursEnd: 7,
        },
      },
      llmConfig: { create: { id: id("llm"), provider: "demo", model: "demo" } },
    },
  });
  await prisma.membership.create({
    data: { id: id("mem"), workspaceId: workspace.id, userId: user.id, role: "OWNER" },
  });
  const session = await issueSession(user.id);
  await audit({
    workspaceId: workspace.id,
    actor: { type: "user", id: user.id, scopes: ["read"] },
    action: "workspace.created",
    targetType: "workspace",
    targetId: workspace.id,
  });
  return { user: publicUser(user), workspace, session };
}

export function csrfMatches(cookie: string, sent: string, hash: string): boolean {
  if (!cookie || !sent || !hash) return false;
  const cookieBuf = Buffer.from(cookie);
  const sentBuf = Buffer.from(sent);
  if (cookieBuf.length !== sentBuf.length || !timingSafeEqual(cookieBuf, sentBuf)) return false;
  const digest = Buffer.from(sha256(cookie));
  const stored = Buffer.from(hash);
  if (digest.length !== stored.length) return false;
  return timingSafeEqual(digest, stored);
}

export function assertRuntimeSecrets(): void {
  const production = process.env.NODE_ENV === "production";
  if (!production) return;
  if (!process.env.TOKEN_ENCRYPTION_KEY || usingDevEncryptionKey()) {
    throw new Error("Refusing to start in production with the public TOKEN_ENCRYPTION_KEY. Generate one with: openssl rand -hex 32");
  }
  const databaseUrl = process.env.DATABASE_URL ?? "";
  if (process.env.ALLOW_DEFAULT_DB_PASSWORD !== "true" && databaseUrl.includes("postnewsroom:postnewsroom@")) {
    throw new Error(
      "Refusing to start in production with the default database password. Set DATABASE_URL to a private password. ALLOW_DEFAULT_DB_PASSWORD=true is only for a local demo.",
    );
  }
}

export async function loginUser(email: string, password: string) {
  const user = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);
  if (!user || !ok) throw new DomainError("AUTH", "Email or password is wrong.", 401);
  const session = await issueSession(user.id);
  const memberships = await prisma.membership.findMany({ where: { userId: user.id } });
  for (const membership of memberships) {
    await audit({
      workspaceId: membership.workspaceId,
      actor: { type: "user", id: user.id, scopes: ["read"] },
      action: "auth.login",
      targetType: "user",
      targetId: user.id,
    });
  }
  return { user: publicUser(user), session };
}

export async function loginDemo() {
  if (process.env.ALLOW_DEMO_LOGIN !== "true") {
    throw new DomainError("FORBIDDEN", "Demo sign-in is turned off on this server.", 403);
  }
  const user = await prisma.user.findUnique({ where: { email: "ava@northwind.studio" } });
  if (!user) throw new DomainError("NOT_FOUND", "The demo desk is not seeded yet.", 404);
  const session = await issueSession(user.id);
  const membership = await prisma.membership.findFirst({ where: { userId: user.id, role: "OWNER" } });
  if (membership) {
    await audit({
      workspaceId: membership.workspaceId,
      actor: { type: "user", id: user.id, scopes: ["read"] },
      action: "auth.demo",
      targetType: "user",
      targetId: user.id,
    });
  }
  return { user: publicUser(user), session };
}

export async function logoutToken(token: string) {
  await prisma.session.deleteMany({ where: { tokenHash: sha256(token) } });
}

export async function userFromToken(token: string) {
  const session = await prisma.session.findUnique({
    where: { tokenHash: sha256(token) },
    include: { user: { include: { memberships: { include: { workspace: true }, orderBy: { createdAt: "asc" } } } } },
  });
  if (!session || session.expiresAt.getTime() < Date.now()) return null;
  return { user: session.user, csrfHash: session.csrfHash };
}

export async function userFromApiKey(token: string) {
  const row = await prisma.apiKey.findUnique({
    where: { hash: sha256(token) },
    include: { user: true },
  });
  if (!row || row.revokedAt) return null;
  await prisma.apiKey.update({ where: { id: row.id }, data: { lastUsedAt: new Date() } });
  return row;
}

function publicUser(user: { id: string; email: string; name: string }) {
  return { id: user.id, email: user.email, name: user.name };
}

export async function requireMembership(workspaceId: string, userId: string) {
  const membership = await prisma.membership.findUnique({
    where: { workspaceId_userId: { workspaceId, userId } },
    include: { workspace: true },
  });
  if (!membership) throw new DomainError("FORBIDDEN", "You are not in this workspace.", 403);
  return membership;
}

export function requireManager(actor: Actor): void {
  if (actor.type !== "user" || !actor.role || !canManageWorkspace(actor.role as Role)) {
    throw new DomainError("FORBIDDEN", "Only an owner or admin can do that.", 403);
  }
}

export async function registrationOpen(): Promise<boolean> {
  if (process.env.ALLOW_REGISTRATION === "true") return true;
  if (process.env.ALLOW_REGISTRATION === "false") return false;
  const owners = await prisma.user.count();
  return owners === 0;
}

async function requireBrand(workspaceId: string, brandId: string) {
  const brand = await prisma.brand.findFirst({
    where: { id: brandId, workspaceId },
    include: { accounts: true, examples: { orderBy: { createdAt: "desc" }, take: 12 } },
  });
  if (!brand) throw new DomainError("NOT_FOUND", "That brand is not in this workspace.", 404);
  return brand;
}

export async function createBrand(input: {
  workspaceId: string;
  actor: Actor;
  name: string;
  description?: string;
  timezone?: string;
  pillars?: string[];
  goals?: string;
  voice?: VoiceProfile;
}) {
  if (!canManageWorkspace((input.actor.role ?? "VIEWER") as Role) && input.actor.type !== "api_key") {
    requireScope(input.actor, "draft");
  }
  const brand = await prisma.brand.create({
    data: {
      id: id("br"),
      workspaceId: input.workspaceId,
      name: input.name.trim(),
      slug: `${slugify(input.name)}-${id("x").slice(-4)}`,
      description: input.description ?? "",
      timezone: input.timezone ?? "UTC",
      pillars: input.pillars ?? [],
      goals: input.goals ?? "",
      voice: {
        tone: input.voice?.tone ?? "",
        principles: input.voice?.principles ?? [],
        avoid: input.voice?.avoid ?? [],
        exemplars: input.voice?.exemplars ?? [],
        avgLength: input.voice?.avgLength ?? 0,
        learnedSummary: "",
      },
    },
  });
  await audit({
    workspaceId: input.workspaceId,
    actor: input.actor,
    action: "brand.created",
    targetType: "brand",
    targetId: brand.id,
  });
  return brand;
}

export async function listBrands(workspaceId: string) {
  const rows = await prisma.brand.findMany({ where: { workspaceId }, orderBy: { name: "asc" }, include: { accounts: true } });
  return redactForClient(rows);
}

export async function updateBrand(
  workspaceId: string,
  brandId: string,
  actor: Actor,
  patch: { name?: string; description?: string; goals?: string; pillars?: string[]; timezone?: string; voice?: VoiceProfile; bestHours?: number[] },
) {
  await requireBrand(workspaceId, brandId);
  const brand = await prisma.brand.update({
    where: { id: brandId },
    data: {
      name: patch.name,
      description: patch.description,
      goals: patch.goals,
      pillars: patch.pillars,
      timezone: patch.timezone,
      bestHours: patch.bestHours,
      voice: patch.voice
        ? {
            tone: patch.voice.tone,
            principles: patch.voice.principles,
            avoid: patch.voice.avoid,
            exemplars: patch.voice.exemplars,
            avgLength: patch.voice.avgLength,
            learnedSummary: patch.voice.learnedSummary,
          }
        : undefined,
    },
  });
  await audit({ workspaceId, actor, action: "brand.updated", targetType: "brand", targetId: brandId });
  return brand;
}

export async function addMember(workspaceId: string, actor: Actor, email: string, role: string) {
  if (actor.type !== "user" || !canManageWorkspace((actor.role ?? "VIEWER") as Role)) {
    throw new DomainError("FORBIDDEN", "Only an owner or admin can change the team.", 403);
  }
  if (!isRole(role) || role === "OWNER") throw new DomainError("VALIDATION", "Choose admin, editor, analyst, client, or viewer.");
  const user = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  if (!user) throw new DomainError("NOT_FOUND", "That person needs to register first. This version does not send invite email.", 404);
  const membership = await prisma.membership.upsert({
    where: { workspaceId_userId: { workspaceId, userId: user.id } },
    update: { role },
    create: { id: id("mem"), workspaceId, userId: user.id, role },
  });
  await audit({ workspaceId, actor, action: "member.upserted", targetType: "membership", targetId: membership.id, metadata: { role, email: user.email } });
  return membership;
}

export async function listMembers(workspaceId: string) {
  return prisma.membership.findMany({ where: { workspaceId }, include: { user: true }, orderBy: { createdAt: "asc" } });
}

export async function connectAccount(input: {
  workspaceId: string;
  actor: Actor;
  brandId: string;
  provider: string;
  demo?: boolean;
  handle?: string;
  displayName?: string;
  credentials?: Record<string, string>;
  tokenExpiresAt?: string | null;
}) {
  requireManager(input.actor);
  if (!isProviderId(input.provider)) throw new DomainError("VALIDATION", "Unknown network.");
  const brand = await requireBrand(input.workspaceId, input.brandId);
  if (input.demo) {
    if (process.env.ALLOW_DEMO_ACCOUNTS === "false") {
      throw new DomainError("FORBIDDEN", "Demo accounts are turned off on this server.", 403);
    }
    const handle = input.handle || `${slugify(brand.name)}.demo`;
    const account = await prisma.socialAccount.create({
      data: {
        id: id("acc"),
        brandId: brand.id,
        provider: input.provider,
        handle,
        displayName: input.displayName || brand.name,
        status: "DEMO",
        health: "HEALTHY",
        healthDetail: "Practice account. Publishing stays on this server and returns a demo.social link.",
        isDemo: true,
        externalId: `demo:${input.provider}:${handle}`,
      },
    });
    await audit({
      workspaceId: input.workspaceId,
      actor: input.actor,
      action: "account.connected",
      targetType: "social_account",
      targetId: account.id,
      metadata: { provider: input.provider, demo: true },
    });
    return redactForClient(account);
  }
  const credentials = input.credentials ?? {};
  for (const key of ["instanceUrl", "service"]) {
    const value = credentials[key];
    if (!value) continue;
    try {
      await assertEgressUrl(value, policyFor("provider"));
    } catch (error) {
      const message = error instanceof Error ? error.message : "That account URL is not allowed.";
      throw new DomainError("VALIDATION", message, 400);
    }
  }
  const adapter = adapterFor(input.provider, false);
  const verified = await adapter.verifyCredentials(credentials, fetch);
  const account = await prisma.socialAccount.create({
    data: {
      id: id("acc"),
      brandId: brand.id,
      provider: input.provider,
      handle: verified.handle,
      displayName: verified.displayName,
      externalId: verified.externalId,
      credentialsEnc: encryptJson(credentials),
      status: "CONNECTED",
      health: "HEALTHY",
      healthDetail: "Credentials were accepted.",
      tokenExpiresAt: input.tokenExpiresAt ? new Date(input.tokenExpiresAt) : null,
      lastCheckedAt: new Date(),
      isDemo: false,
    },
  });
  await audit({
    workspaceId: input.workspaceId,
    actor: input.actor,
    action: "account.connected",
    targetType: "social_account",
    targetId: account.id,
    metadata: { provider: input.provider, demo: false },
  });
  return redactForClient(account);
}

export async function listAccounts(workspaceId: string, brandId?: string) {
  const rows = await prisma.socialAccount.findMany({
    where: { brand: { workspaceId, ...(brandId ? { id: brandId } : {}) } },
    orderBy: { createdAt: "asc" },
  });
  return redactForClient(rows);
}

export async function checkConnections(workspaceId: string, actor: Actor) {
  requireScope(actor, "read");
  const accounts = await prisma.socialAccount.findMany({ where: { brand: { workspaceId } }, include: { brand: true } });
  const results = [];
  for (const account of accounts) {
    let health = "HEALTHY";
    let detail = "Credentials were accepted.";
    if (account.isDemo) {
      detail = "Demo account. No network was called.";
    } else if (account.tokenExpiresAt && account.tokenExpiresAt.getTime() < Date.now()) {
      health = "EXPIRED";
      detail = "The saved token is past its expiry. Reconnect before queued posts fail.";
    } else if (account.tokenExpiresAt && account.tokenExpiresAt.getTime() < Date.now() + 7 * 86400000) {
      const days = Math.max(1, Math.ceil((account.tokenExpiresAt.getTime() - Date.now()) / 86400000));
      health = "EXPIRING";
      detail = `The token expires in ${days} day${days === 1 ? "" : "s"}. Reconnect it. This warning goes to every admin, not only the owner.`;
    } else {
      try {
        const adapter = adapterFor(account.provider, false);
        await adapter.verifyCredentials(decryptJson(account.credentialsEnc), fetch);
      } catch (error) {
        health = "DISCONNECTED";
        detail = error instanceof Error ? error.message : "The account could not be checked.";
      }
    }
    const changed = health !== account.health;
    await prisma.socialAccount.update({
      where: { id: account.id },
      data: { health, healthDetail: detail, lastCheckedAt: new Date() },
    });
    if (changed && health !== "HEALTHY") {
      await notifyAdmins({
        workspaceId,
        kind: "connection.health",
        title: `${account.brand.name} on ${providerSpec(account.provider)?.label ?? account.provider} is ${health.toLowerCase()}`,
        body: detail,
        href: "/desk/accounts",
      });
      if (health === "EXPIRING" || health === "EXPIRED") {
        await enqueueWebhook(workspaceId, "connection.expiring", {
          accountId: account.id,
          provider: account.provider,
          health,
          detail,
        });
      }
    }
    results.push({ id: account.id, health, detail });
  }
  await audit({ workspaceId, actor, action: "connection.checked", targetType: "workspace", targetId: workspaceId, metadata: { count: results.length } });
  return results;
}

const postInclude = {
  variants: true,
  media: true,
  targets: true,
  approvals: { orderBy: { createdAt: "desc" as const }, take: 5 },
  brand: true,
} satisfies Prisma.PostInclude;

function hashFor(input: { body: string; variants: { provider: string; body: string }[]; mediaIds: string[]; accountIds: string[] }) {
  return contentHash(input);
}

export async function createPost(input: {
  workspaceId: string;
  actor: Actor;
  brandId: string;
  title?: string;
  body: string;
  accountIds?: string[];
  variants?: { provider: string; body: string }[];
  mediaIds?: string[];
  scheduledAt?: string | null;
  clientKey?: string | null;
  agentRunId?: string;
}) {
  requireScope(input.actor, "draft");
  const brand = await requireBrand(input.workspaceId, input.brandId);
  if (input.clientKey) {
    const existing = await prisma.post.findUnique({
      where: { brandId_clientKey: { brandId: brand.id, clientKey: input.clientKey } },
      include: postInclude,
    });
    if (existing) return redactForClient(existing);
  }
  const accountIds = await ownedAccounts(brand.id, input.accountIds ?? []);
  const mediaIds = await ownedMedia(input.workspaceId, input.mediaIds ?? []);
  const variants = (input.variants ?? []).filter((item) => isProviderId(item.provider));
  const content = hashFor({ body: input.body, variants, mediaIds, accountIds });
  const post = await prisma.post.create({
    data: {
      id: id("post"),
      brandId: brand.id,
      authorId: input.actor.type === "user" ? input.actor.id : "",
      agentRunId: input.agentRunId ?? "",
      title: input.title ?? "",
      body: input.body,
      contentHash: content,
      status: "DRAFT",
      accountIds,
      clientKey: input.clientKey || null,
      scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
      variants: { create: variants.map((item) => ({ id: id("var"), provider: item.provider, body: item.body })) },
    },
    include: postInclude,
  });
  if (mediaIds.length) {
    await prisma.mediaAsset.updateMany({ where: { id: { in: mediaIds } }, data: { postId: post.id } });
  }
  await audit({
    workspaceId: input.workspaceId,
    actor: input.actor,
    action: "post.drafted",
    targetType: "post",
    targetId: post.id,
    metadata: { hash: content, agentRunId: input.agentRunId ?? "" },
  });
  return redactForClient(await prisma.post.findUniqueOrThrow({ where: { id: post.id }, include: postInclude }));
}

async function ownedAccounts(brandId: string, accountIds: string[]) {
  if (!accountIds.length) return [];
  const rows = await prisma.socialAccount.findMany({ where: { brandId, id: { in: accountIds } } });
  if (rows.length !== new Set(accountIds).size) throw new DomainError("VALIDATION", "One of those accounts is not on this brand.");
  return rows.map((row) => row.id);
}

async function ownedMedia(workspaceId: string, mediaIds: string[]) {
  if (!mediaIds.length) return [];
  const rows = await prisma.mediaAsset.findMany({ where: { workspaceId, id: { in: mediaIds } } });
  if (rows.length !== new Set(mediaIds).size) throw new DomainError("VALIDATION", "One of those files is not in this workspace.");
  return rows.map((row) => row.id);
}

export async function updatePost(
  workspaceId: string,
  postId: string,
  actor: Actor,
  patch: {
    title?: string;
    body?: string;
    accountIds?: string[];
    variants?: { provider: string; body: string }[];
    mediaIds?: string[];
    scheduledAt?: string | null;
  },
) {
  requireScope(actor, "draft");
  const post = await prisma.post.findFirst({
    where: { id: postId, brand: { workspaceId } },
    include: postInclude,
  });
  if (!post) throw new DomainError("NOT_FOUND", "Post not found.", 404);
  const contentTouch = patch.body !== undefined || patch.variants !== undefined || patch.mediaIds !== undefined || patch.accountIds !== undefined;
  if (contentTouch && (post.status === "PUBLISHED" || post.status === "PARTIAL" || post.targets.some((target) => target.externalId || target.status === "PUBLISHED"))) {
    throw new DomainError(
      "LOCKED",
      "This post already has a network id. It cannot be edited in place. Duplicate the copy as a new draft after you confirm what is live.",
      409,
    );
  }
  const accountIds = patch.accountIds ? await ownedAccounts(post.brandId, patch.accountIds) : post.accountIds;
  const mediaIds = patch.mediaIds ? await ownedMedia(workspaceId, patch.mediaIds) : post.media.map((file) => file.id);
  const variants = patch.variants
    ? patch.variants.filter((item) => isProviderId(item.provider))
    : post.variants.map((item) => ({ provider: item.provider, body: item.body }));
  const body = patch.body ?? post.body;
  const nextHash = hashFor({ body, variants, mediaIds, accountIds });
  const updated = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Post" WHERE id = ${postId} FOR UPDATE`;
    const current = await tx.post.findFirst({ where: { id: postId }, select: { contentHash: true, status: true } });
    if (!current) throw new DomainError("NOT_FOUND", "Post not found.", 404);
    const nextStatus = nextHash !== current.contentHash && current.status !== "DRAFT" && current.status !== "PUBLISHED" ? "DRAFT" : undefined;
    if (patch.variants) {
      await tx.postVariant.deleteMany({ where: { postId } });
      if (variants.length) {
        await tx.postVariant.createMany({
          data: variants.map((item) => ({ id: id("var"), postId, provider: item.provider, body: item.body })),
        });
      }
    }
    if (patch.mediaIds) {
      await tx.mediaAsset.updateMany({ where: { postId }, data: { postId: null } });
      if (mediaIds.length) await tx.mediaAsset.updateMany({ where: { id: { in: mediaIds }, workspaceId }, data: { postId } });
    }
    const saved = await tx.post.update({
      where: { id: postId },
      data: {
        title: patch.title,
        body,
        accountIds,
        contentHash: nextHash,
        status: nextStatus,
        scheduledAt: patch.scheduledAt === undefined ? undefined : patch.scheduledAt ? new Date(patch.scheduledAt) : null,
      },
      include: postInclude,
    });
    if (nextHash !== current.contentHash) {
      await tx.approval.updateMany({
        where: { postId, status: { in: ["PENDING", "APPROVED"] }, contentHash: { not: nextHash } },
        data: { status: "INVALIDATED", note: "The draft changed, so this approval no longer matches it." },
      });
    }
    return saved;
  });
  if (nextHash !== post.contentHash) {
    if (patch.body && patch.body !== post.body) {
      await prisma.voiceExample.create({
        data: { id: id("vox"), brandId: post.brandId, source: "human_edit", before: post.body, after: patch.body, weight: 2 },
      });
    }
    await audit({
      workspaceId,
      actor,
      action: "approval.invalidated",
      targetType: "post",
      targetId: postId,
      metadata: { from: post.contentHash, to: nextHash },
    });
    await enqueueWebhook(workspaceId, "approval.invalidated", { postId, hash: nextHash });
  }
  await audit({ workspaceId, actor, action: "post.updated", targetType: "post", targetId: postId, metadata: { hash: nextHash } });
  return redactForClient(updated);
}

export async function listPosts(workspaceId: string, filter: { brandId?: string; from?: string; to?: string; status?: string }) {
  const rows = await prisma.post.findMany({
    where: {
      brand: { workspaceId, ...(filter.brandId ? { id: filter.brandId } : {}) },
      status: filter.status,
      ...(filter.from || filter.to
        ? { scheduledAt: { gte: filter.from ? new Date(filter.from) : undefined, lte: filter.to ? new Date(filter.to) : undefined } }
        : {}),
    },
    include: postInclude,
    orderBy: [{ scheduledAt: "asc" }, { createdAt: "desc" }],
    take: 200,
  });
  return redactForClient(rows);
}

export async function getPost(workspaceId: string, postId: string) {
  const post = await prisma.post.findFirst({ where: { id: postId, brand: { workspaceId } }, include: postInclude });
  if (!post) throw new DomainError("NOT_FOUND", "Post not found.", 404);
  return redactForClient(post);
}

export async function submitPost(workspaceId: string, postId: string, actor: Actor, note = "") {
  requireScope(actor, "draft");
  const post = await getPost(workspaceId, postId);
  const approval = await prisma.approval.create({
    data: {
      id: id("apr"),
      workspaceId,
      brandId: post.brandId,
      kind: "POST",
      status: "PENDING",
      required: true,
      postId: post.id,
      contentHash: post.contentHash,
      snapshot: snapshotOf(post),
      requestedBy: actor.id,
      note,
      agentRunId: post.agentRunId,
    },
  });
  await prisma.post.update({ where: { id: post.id }, data: { status: post.status === "DRAFT" ? "PENDING_APPROVAL" : post.status } });
  await audit({ workspaceId, actor, action: "approval.requested", targetType: "approval", targetId: approval.id, metadata: { hash: post.contentHash } });
  await enqueueWebhook(workspaceId, "approval.requested", { approvalId: approval.id, postId: post.id, hash: post.contentHash });
  return approval;
}

function snapshotOf(post: { title: string; body: string; contentHash: string; accountIds: string[]; variants: { provider: string; body: string }[] }): Prisma.InputJsonValue {
  return {
    title: post.title,
    body: post.body,
    hash: post.contentHash,
    accountIds: post.accountIds,
    variants: post.variants.map((item) => ({ provider: item.provider, body: item.body })),
  };
}

export async function schedulePost(workspaceId: string, postId: string, actor: Actor, scheduledAt: string) {
  requireScope(actor, "schedule");
  const post = await getPost(workspaceId, postId);
  const approved = await prisma.approval.findFirst({
    where: { postId, kind: "POST", status: "APPROVED", contentHash: post.contentHash },
  });
  if (!approved) {
    throw new DomainError("APPROVAL_REQUIRED", "Approve this exact draft before it is scheduled.", 409);
  }
  const blocking = await prisma.approval.findFirst({
    where: { postId, status: "PENDING", required: true, contentHash: post.contentHash },
  });
  if (blocking) {
    throw new DomainError("APPROVAL_REQUIRED", "This exact draft is still waiting for approval.", 409);
  }
  if (post.targets.some((target) => target.externalId || target.status === "PUBLISHED")) {
    throw new DomainError("LOCKED", "This post already reached a network. Start a new draft instead.", 409);
  }
  await ensureTargets(prisma, post);
  const when = new Date(scheduledAt);
  await prisma.post.update({ where: { id: postId }, data: { scheduledAt: when, status: "SCHEDULED" } });
  await audit({ workspaceId, actor, action: "post.scheduled", targetType: "post", targetId: postId, metadata: { scheduledAt } });
  return getPost(workspaceId, postId);
}

type TargetDb = Pick<Prisma.TransactionClient, "socialAccount" | "postTarget">;

async function ensureTargets(db: TargetDb, post: { id: string; accountIds: string[]; brandId: string }) {
  const accounts = await db.socialAccount.findMany({ where: { id: { in: post.accountIds }, brandId: post.brandId } });
  for (const account of accounts) {
    const existing = await db.postTarget.findFirst({ where: { postId: post.id, accountId: account.id } });
    if (existing) continue;
    try {
      await db.postTarget.create({
        data: {
          id: id("tgt"),
          postId: post.id,
          accountId: account.id,
          provider: account.provider,
          status: "PENDING",
          idempotencyKey: id("idem"),
        },
      });
    } catch (error) {
      if (!isUnique(error)) throw error;
    }
  }
}

function isUnique(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && (error as { code: string }).code === "P2002";
}

export async function listApprovals(workspaceId: string, status?: string, actor?: Actor) {
  let sharedPostIds: string[] | undefined;
  if (actor?.role === "CLIENT") {
    const shares = await prisma.postShare.findMany({
      where: { workspaceId, userId: actor.id, expiresAt: { gt: new Date() } },
      select: { postId: true },
    });
    sharedPostIds = shares.map((share) => share.postId);
  }
  const rows = await prisma.approval.findMany({
    where: {
      workspaceId,
      status: status || undefined,
      ...(sharedPostIds ? { postId: { in: sharedPostIds }, kind: "POST" } : {}),
    },
    include: { post: { include: { variants: true, brand: true } }, message: { include: { thread: true } } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return redactForClient(rows);
}

function assertCanDecide(actor: Actor, kind: string): void {
  if (actor.type === "client_link") return;
  if (actor.type === "user") {
    if (!actor.role || !canDecideApproval(actor.role as Role)) {
      throw new DomainError("FORBIDDEN", "Your role cannot decide approvals.", 403);
    }
    return;
  }
  if (actor.type === "api_key") {
    requireScope(actor, kind === "REPLY" ? "reply" : "schedule");
    return;
  }
  throw new DomainError("FORBIDDEN", "This caller cannot decide approvals.", 403);
}

export async function decideApproval(input: {
  workspaceId: string;
  approvalId: string;
  actor: Actor;
  decision: "approve" | "reject";
  scheduledAt?: string | null;
}) {
  const existing = await prisma.approval.findFirst({
    where: { id: input.approvalId, workspaceId: input.workspaceId },
    include: { post: true, message: true },
  });
  if (!existing) throw new DomainError("NOT_FOUND", "Approval not found.", 404);
  assertCanDecide(input.actor, existing.kind);
  if (existing.status !== "PENDING") throw new DomainError("CONFLICT", `This approval is already ${existing.status.toLowerCase()}.`, 409);
  if (input.decision === "approve" && existing.kind === "POST") {
    const when = input.scheduledAt ?? existing.post?.scheduledAt?.toISOString() ?? "";
    if (!when) throw new DomainError("VALIDATION", "Add a time, then approve. Changing the time does not change the approved text.");
  }
  if (input.actor.role === "CLIENT" && input.actor.type === "user") {
    if (existing.kind !== "POST" || !existing.postId) {
      throw new DomainError("FORBIDDEN", "A client can approve only a post that was shared with them.", 403);
    }
    await assertClientShare(input.workspaceId, input.actor.id, existing.postId, existing.contentHash);
  }
  const acting =
    input.actor.role === "CLIENT" || input.actor.type === "client_link"
      ? { ...input.actor, scopes: [...new Set([...input.actor.scopes, "schedule", "reply"])] }
      : input.actor;
  const result = await prisma.$transaction(async (tx) => {
    if (existing.postId) await tx.$queryRaw`SELECT id FROM "Post" WHERE id = ${existing.postId} FOR UPDATE`;
    if (existing.messageId) await tx.$queryRaw`SELECT id FROM "InboxMessage" WHERE id = ${existing.messageId} FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM "Approval" WHERE id = ${existing.id} FOR UPDATE`;
    const approval = await tx.approval.findFirst({
      where: { id: existing.id, workspaceId: input.workspaceId },
      include: { post: true, message: true },
    });
    if (!approval || approval.status !== "PENDING") {
      throw new DomainError("CONFLICT", "This approval was already decided.", 409);
    }
    if (input.actor.role === "CLIENT" && input.actor.type === "user") {
      if (approval.kind !== "POST" || !approval.postId) {
        throw new DomainError("FORBIDDEN", "A client can approve only a post that was shared with them.", 403);
      }
      const share = await tx.postShare.findUnique({ where: { postId_userId: { postId: approval.postId, userId: input.actor.id } } });
      if (!share || share.workspaceId !== input.workspaceId || share.expiresAt.getTime() < Date.now()) {
        throw new DomainError("FORBIDDEN", "This draft was not shared with you. Ask the editor to share it.", 403);
      }
      if (share.contentHash !== approval.contentHash) {
        throw new DomainError("STALE_APPROVAL", "This draft changed after it was shared. Ask the editor to share the new text.", 409);
      }
    }
    if (approval.kind === "POST" && approval.post && approval.contentHash !== approval.post.contentHash) {
      await tx.approval.update({
        where: { id: approval.id },
        data: { status: "INVALIDATED", note: "The draft changed after this approval was requested." },
      });
      throw new DomainError("STALE_APPROVAL", "This draft changed after it was submitted. Approve the new version.", 409);
    }
    if (approval.kind === "REPLY" && approval.message && approval.contentHash !== sha256(approval.message.body)) {
      await tx.approval.update({
        where: { id: approval.id },
        data: { status: "INVALIDATED", note: "The reply changed after it was submitted." },
      });
      throw new DomainError("STALE_APPROVAL", "The reply changed after it was submitted.", 409);
    }
    if (input.decision === "reject") {
      await tx.approval.update({
        where: { id: approval.id },
        data: { status: "REJECTED", decidedBy: acting.id, decidedAt: new Date() },
      });
      if (approval.postId) await tx.post.update({ where: { id: approval.postId }, data: { status: "DRAFT" } });
      return { kind: "reject" as const, approvalId: approval.id, messageId: null, hash: approval.contentHash };
    }
    const claimed = await tx.approval.updateMany({
      where: { id: approval.id, status: "PENDING", contentHash: approval.contentHash },
      data: { status: "APPROVED", decidedBy: acting.id, decidedAt: new Date() },
    });
    if (!claimed.count) throw new DomainError("STALE_APPROVAL", "This draft changed after it was submitted. Approve the new version.", 409);
    if (approval.kind === "POST" && approval.post) {
      const fresh = await tx.post.findUnique({ where: { id: approval.post.id } });
      if (!fresh || fresh.contentHash !== approval.contentHash) {
        await tx.approval.update({
          where: { id: approval.id },
          data: { status: "INVALIDATED", note: "The draft changed after this approval was requested." },
        });
        throw new DomainError("STALE_APPROVAL", "This draft changed after it was submitted. Approve the new version.", 409);
      }
      const when = input.scheduledAt ?? fresh.scheduledAt?.toISOString() ?? "";
      requireScope(acting, "schedule");
      await ensureTargets(tx, fresh);
      await tx.post.update({
        where: { id: fresh.id },
        data: { status: "SCHEDULED", scheduledAt: new Date(when) },
      });
    }
    return { kind: "approve" as const, approvalId: approval.id, messageId: approval.kind === "REPLY" ? approval.messageId : null, hash: approval.contentHash };
  });
  if (result.kind === "reject") {
    await audit({ workspaceId: input.workspaceId, actor: acting, action: "approval.rejected", targetType: "approval", targetId: result.approvalId });
    return prisma.approval.findUniqueOrThrow({ where: { id: result.approvalId } });
  }
  if (result.messageId) await sendReply(input.workspaceId, result.messageId, acting);
  await audit({
    workspaceId: input.workspaceId,
    actor: acting,
    action: "approval.approved",
    targetType: "approval",
    targetId: result.approvalId,
    metadata: { hash: result.hash },
  });
  return prisma.approval.findUniqueOrThrow({ where: { id: result.approvalId } });
}

async function assertClientShare(workspaceId: string, userId: string, postId: string, contentHash: string): Promise<void> {
  const share = await prisma.postShare.findUnique({ where: { postId_userId: { postId, userId } } });
  if (!share || share.workspaceId !== workspaceId || share.expiresAt.getTime() < Date.now()) {
    throw new DomainError("FORBIDDEN", "This draft was not shared with you. Ask the editor to share it.", 403);
  }
  if (share.contentHash !== contentHash) {
    throw new DomainError("STALE_APPROVAL", "This draft changed after it was shared. Ask the editor to share the new text.", 409);
  }
}

export async function createClientLink(
  workspaceId: string,
  postId: string,
  actor: Actor,
  label = "Client",
  shareEmail?: string,
) {
  requireScope(actor, "draft");
  const post = await getPost(workspaceId, postId);
  let shareUser: { id: string; email: string } | null = null;
  if (shareEmail) {
    const email = shareEmail.trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email } });
    const membership = user
      ? await prisma.membership.findUnique({ where: { workspaceId_userId: { workspaceId, userId: user.id } } })
      : null;
    if (!user || !membership || membership.role !== "CLIENT") {
      throw new DomainError("VALIDATION", "Share with a client member. Invite them from Settings with the client role first.", 400);
    }
    shareUser = { id: user.id, email: user.email };
  }
  const token = randomToken(24);
  const expiresAt = new Date(Date.now() + 14 * 86400000);
  const link = await prisma.approvalLink.create({
    data: {
      id: id("lnk"),
      workspaceId,
      postId: post.id,
      tokenHash: sha256(token),
      label,
      contentHash: post.contentHash,
      expiresAt,
    },
  });
  if (shareUser) {
    await prisma.postShare.upsert({
      where: { postId_userId: { postId: post.id, userId: shareUser.id } },
      create: {
        id: id("shr"),
        workspaceId,
        postId: post.id,
        userId: shareUser.id,
        contentHash: post.contentHash,
        expiresAt,
      },
      update: { contentHash: post.contentHash, expiresAt },
    });
    await audit({
      workspaceId,
      actor,
      action: "approval.shared",
      targetType: "post",
      targetId: post.id,
      metadata: { email: shareUser.email },
    });
  }
  await audit({ workspaceId, actor, action: "approval.link_created", targetType: "approval_link", targetId: link.id });
  return { token, expiresAt: link.expiresAt, path: `/review/${token}` };
}

export async function readPublicApproval(token: string) {
  const link = await prisma.approvalLink.findUnique({
    where: { tokenHash: sha256(token) },
    include: { post: { include: { variants: true, media: true, brand: true, approvals: { orderBy: { createdAt: "desc" }, take: 3 } } } },
  });
  if (!link || link.expiresAt.getTime() < Date.now()) throw new DomainError("NOT_FOUND", "This approval link is missing or expired.", 404);
  const bound = link.contentHash.length > 0 && link.contentHash === link.post.contentHash;
  if (!bound) {
    return {
      label: link.label,
      brand: link.post.brand.name,
      post: {
        id: link.post.id,
        title: "",
        body: "",
        hash: link.contentHash,
        variants: [],
        scheduledAt: null,
        status: link.post.status,
      },
      approval: null,
      message: "This link is not for the current draft. Ask the editor for a new link.",
      product: product.name,
    };
  }
  const pending = link.post.approvals.find((item) => item.status === "PENDING" && item.contentHash === link.contentHash) ?? null;
  const stale = pending ? pending.contentHash !== link.post.contentHash : false;
  return {
    label: link.label,
    brand: link.post.brand.name,
    post: {
      id: link.post.id,
      title: link.post.title,
      body: link.post.body,
      hash: link.post.contentHash,
      variants: link.post.variants,
      scheduledAt: link.post.scheduledAt,
      status: link.post.status,
    },
    approval: pending ? { id: pending.id, status: pending.status, hash: pending.contentHash, stale } : null,
    product: product.name,
  };
}

export async function decidePublicApproval(token: string, decision: "approve" | "reject") {
  const view = await readPublicApproval(token);
  if (!view.approval || view.approval.status !== "PENDING") {
    throw new DomainError("CONFLICT", "There is no pending approval on this draft.", 409);
  }
  if (view.approval.stale) throw new DomainError("STALE_APPROVAL", "The draft changed after this link was sent.", 409);
  const link = await prisma.approvalLink.findUniqueOrThrow({ where: { tokenHash: sha256(token) } });
  return decideApproval({
    workspaceId: link.workspaceId,
    approvalId: view.approval.id,
    actor: { type: "client_link", id: link.id, scopes: ["read", "schedule"], role: "CLIENT" },
    decision,
    scheduledAt: view.post.scheduledAt ? new Date(view.post.scheduledAt).toISOString() : undefined,
  });
}

export async function listInbox(workspaceId: string, brandId?: string) {
  const rows = await prisma.inboxThread.findMany({
    where: { brand: { workspaceId, ...(brandId ? { id: brandId } : {}) } },
    include: { messages: { orderBy: { createdAt: "asc" } }, account: true },
    orderBy: { updatedAt: "desc" },
  });
  return redactForClient(rows);
}

export async function addReplyDraft(input: {
  workspaceId: string;
  actor: Actor;
  threadId: string;
  body: string;
  agentRunId?: string;
  queue: boolean;
}) {
  requireScope(input.actor, "reply");
  const thread = await prisma.inboxThread.findFirst({
    where: { id: input.threadId, brand: { workspaceId: input.workspaceId } },
  });
  if (!thread) throw new DomainError("NOT_FOUND", "Thread not found.", 404);
  const message = await prisma.inboxMessage.create({
    data: {
      id: id("msg"),
      threadId: thread.id,
      direction: "OUTBOUND",
      body: input.body,
      status: "DRAFT",
      agentRunId: input.agentRunId ?? "",
    },
  });
  let approvalId = "";
  if (input.queue) {
    const approval = await prisma.approval.create({
      data: {
        id: id("apr"),
        workspaceId: input.workspaceId,
        brandId: thread.brandId,
        kind: "REPLY",
        status: "PENDING",
        required: true,
        messageId: message.id,
        contentHash: sha256(input.body),
        snapshot: { body: input.body, threadId: thread.id },
        requestedBy: input.actor.id,
        agentRunId: input.agentRunId ?? "",
      },
    });
    approvalId = approval.id;
    await enqueueWebhook(input.workspaceId, "inbox.reply_drafted", { threadId: thread.id, messageId: message.id });
  }
  await audit({
    workspaceId: input.workspaceId,
    actor: input.actor,
    action: "inbox.drafted",
    targetType: "inbox_message",
    targetId: message.id,
  });
  return { message, approvalId };
}

export async function sendReply(workspaceId: string, messageId: string, actor: Actor, options?: { policySend?: boolean }) {
  if (actor.type !== "client_link" && actor.role !== "CLIENT") requireScope(actor, "reply");
  const message = await prisma.inboxMessage.findFirst({
    where: { id: messageId, thread: { brand: { workspaceId } } },
    include: { thread: { include: { account: true, brand: true } } },
  });
  if (!message) throw new DomainError("NOT_FOUND", "Reply not found.", 404);
  if (message.status === "SENT") return message;
  const pending = await prisma.approval.findFirst({ where: { messageId: message.id, status: "PENDING", required: true } });
  if (pending) throw new DomainError("APPROVAL_REQUIRED", "This reply is still waiting for approval.", 409);
  const approved = await prisma.approval.findFirst({
    where: { messageId: message.id, status: "APPROVED", contentHash: sha256(message.body) },
  });
  if (!approved && !options?.policySend) {
    throw new DomainError("APPROVAL_REQUIRED", "Approve this exact reply before it is sent.", 409);
  }
  const account = message.thread.account;
  if (!account || account.isDemo) {
    const sent = await prisma.inboxMessage.update({ where: { id: message.id }, data: { status: "SENT" } });
    await prisma.inboxThread.update({ where: { id: message.threadId }, data: { status: "PENDING" } });
    await audit({ workspaceId, actor, action: "inbox.sent", targetType: "inbox_message", targetId: message.id, metadata: { demo: true } });
    return sent;
  }
  if (account.provider === "mastodon" && message.thread.externalId) {
    const credentials = decryptJson(account.credentialsEnc);
    const base = (credentials.instanceUrl ?? "").replace(/\/$/, "");
    await exchange({
      fetchImpl: fetch,
      providerLabel: "Mastodon",
      url: `${base}/api/v1/statuses`,
      method: "POST",
      headers: {
        authorization: `Bearer ${credentials.accessToken}`,
        "content-type": "application/json",
        "idempotency-key": message.id,
      },
      body: JSON.stringify({ status: message.body, in_reply_to_id: message.thread.externalId, visibility: "public" }),
    });
    const sent = await prisma.inboxMessage.update({ where: { id: message.id }, data: { status: "SENT" } });
    await audit({ workspaceId, actor, action: "inbox.sent", targetType: "inbox_message", targetId: message.id, metadata: { provider: "mastodon" } });
    return sent;
  }
  throw new DomainError(
    "STUB",
    `${providerSpec(account.provider)?.label ?? account.provider} replies are not sent by this version. The draft stays in the queue. Bluesky replies need a parent cid we do not store yet.`,
    422,
  );
}

export async function findOpenSlot(workspaceId: string, brandId: string, from = new Date()) {
  const brand = await prisma.brand.findFirst({ where: { id: brandId, workspaceId } });
  if (!brand) throw new DomainError("NOT_FOUND", "That brand is not in this workspace.", 404);
  const posts = await prisma.post.findMany({
    where: { brandId, scheduledAt: { gte: from } },
    select: { scheduledAt: true },
  });
  const taken = new Set(posts.map((post) => post.scheduledAt?.toISOString()));
  const hours = brand.bestHours.length ? brand.bestHours : [9, 15];
  for (let day = 0; day < 21; day += 1) {
    for (const hour of hours) {
      const slot = new Date(from.getTime());
      slot.setUTCDate(slot.getUTCDate() + day);
      slot.setUTCHours(hour, 0, 0, 0);
      if (slot.getTime() <= from.getTime()) continue;
      if (!taken.has(slot.toISOString())) return slot;
    }
  }
  return new Date(from.getTime() + 86400000);
}

export async function saveMedia(input: { workspaceId: string; filename: string; mime: string; bytes: Buffer; alt?: string; actor?: Actor }) {
  assertMediaBytes(input.mime, input.bytes);
  const { mkdir, writeFile } = await import("node:fs/promises");
  const { join } = await import("node:path");
  const dir = join(mediaRoot(), "media");
  await mkdir(dir, { recursive: true });
  const mediaId = id("med");
  const safe = input.filename.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80);
  const path = assertInsideMediaRoot(join(dir, `${mediaId}-${safe || "file"}`));
  await writeFile(path, input.bytes);
  const saved = await prisma.mediaAsset.create({
    data: {
      id: mediaId,
      workspaceId: input.workspaceId,
      filename: input.filename.slice(0, 120),
      mime: input.mime,
      path,
      alt: input.alt ?? "",
      size: input.bytes.length,
    },
  });
  if (input.actor) {
    await audit({
      workspaceId: input.workspaceId,
      actor: input.actor,
      action: "media.uploaded",
      targetType: "media",
      targetId: saved.id,
      metadata: { mime: input.mime, size: input.bytes.length },
    });
  }
  return redactForClient(saved);
}

export async function analyticsOverview(workspaceId: string, brandId: string, from: Date, to: Date) {
  const brand = await requireBrand(workspaceId, brandId);
  const accounts = brand.accounts;
  const snapshots = await prisma.metricSnapshot.findMany({
    where: { accountId: { in: accounts.map((account) => account.id) }, capturedAt: { gte: from, lte: to } },
    orderBy: { capturedAt: "asc" },
  });
  const byDay = new Map<string, { day: string; impressions: number; engagements: number }>();
  let impressions = 0;
  let engagements = 0;
  const followers = new Map<string, { first: number; last: number }>();
  const postScore = new Map<string, number>();
  for (const row of snapshots) {
    const day = row.capturedAt.toISOString().slice(0, 10);
    const engagement = row.likes + row.comments + row.shares + row.saves;
    const bucket = byDay.get(day) ?? { day, impressions: 0, engagements: 0 };
    bucket.impressions += row.impressions;
    bucket.engagements += engagement;
    byDay.set(day, bucket);
    impressions += row.impressions;
    engagements += engagement;
    if (!row.postTargetId) {
      const follower = followers.get(row.accountId) ?? { first: row.followers, last: row.followers };
      follower.last = row.followers;
      followers.set(row.accountId, follower);
    } else {
      postScore.set(row.postTargetId, (postScore.get(row.postTargetId) ?? 0) + engagement);
    }
  }
  const ranked = [...postScore.entries()].sort((a, b) => b[1] - a[1]);
  const topIds = ranked.slice(0, 5).map(([targetId]) => targetId);
  const targets = await prisma.postTarget.findMany({
    where: { id: { in: topIds }, post: { brand: { workspaceId } } },
    include: { post: true },
  });
  const scores = ranked.map(([id]) => postScore.get(id) ?? 0).filter((score) => score > 0);
  const median = scores.length ? scores.slice().sort((a, b) => a - b)[Math.floor(scores.length / 2)] ?? 0 : 0;
  const followerDelta = [...followers.values()].reduce((sum, item) => sum + (item.last - item.first), 0);
  const top = ranked[0];
  const topTarget = targets.find((target) => target.id === top?.[0]);
  return {
    impressions,
    engagements,
    followerDelta,
    series: [...byDay.values()],
    median,
    topTitle: topTarget?.post.title || topTarget?.post.body.slice(0, 80) || "No posts in this window",
    topEngagement: top?.[1] ?? 0,
    topPosts: ranked.slice(0, 5).map(([targetId, score]) => {
      const target = targets.find((item) => item.id === targetId);
      return {
        targetId,
        score,
        title: target?.post.title || target?.post.body.slice(0, 80) || "Post",
        permalink: target?.permalink ?? "",
        provider: target?.provider ?? "",
      };
    }),
  };
}

export function analyticsCsv(overview: Awaited<ReturnType<typeof analyticsOverview>>, brandName: string): string {
  const lines = [
    "section,key,value",
    `summary,brand,${csv(brandName)}`,
    `summary,impressions,${overview.impressions}`,
    `summary,engagements,${overview.engagements}`,
    `summary,follower_delta,${overview.followerDelta}`,
    ...overview.series.map((row) => `day,${row.day},${row.engagements}`),
    ...overview.topPosts.map((post) => `post,${csv(post.title)},${post.score}`),
  ];
  return lines.join("\n");
}

function csv(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

export function analyticsPdf(overview: Awaited<ReturnType<typeof analyticsOverview>>, brandName: string): Buffer {
  return simplePdf([
    `${product.name} report`,
    brandName,
    `Impressions ${overview.impressions}`,
    `Engagements ${overview.engagements}`,
    `Follower change ${overview.followerDelta}`,
    `Top post: ${overview.topTitle}`,
    `Top engagement ${overview.topEngagement} vs median ${overview.median}`,
    "Daily engagements",
    ...overview.series.map((row) => `${row.day}  ${row.engagements}`),
  ]);
}

export async function updateGuardrail(
  workspaceId: string,
  actor: Actor,
  patch: Partial<{ bannedTopics: string[]; maxPostsPerDay: number; maxRepliesPerHour: number; dailyBudgetCents: number; quietHoursStart: number; quietHoursEnd: number }>,
) {
  requireManager(actor);
  const row = await prisma.guardrail.upsert({
    where: { workspaceId },
    update: patch,
    create: {
      id: id("grd"),
      workspaceId,
      bannedTopics: patch.bannedTopics ?? [],
      maxPostsPerDay: patch.maxPostsPerDay ?? 12,
      maxRepliesPerHour: patch.maxRepliesPerHour ?? 20,
      dailyBudgetCents: patch.dailyBudgetCents ?? 500,
      quietHoursStart: patch.quietHoursStart ?? 21,
      quietHoursEnd: patch.quietHoursEnd ?? 7,
    },
  });
  await audit({ workspaceId, actor, action: "guardrail.updated", targetType: "guardrail", targetId: row.id });
  return row;
}

export async function updateLlm(
  workspaceId: string,
  actor: Actor,
  input: { provider: string; model?: string; baseUrl?: string; apiKey?: string },
) {
  requireManager(actor);
  if (input.baseUrl) {
    try {
      await assertEgressUrl(input.baseUrl, policyFor("model"));
    } catch (error) {
      const message = error instanceof Error ? error.message : "That model URL is not allowed.";
      throw new DomainError("VALIDATION", message, 400);
    }
  }
  const existing = await prisma.llmConfig.findUnique({ where: { workspaceId } });
  const apiKeyEnc = input.apiKey ? encryptString(input.apiKey) : existing?.apiKeyEnc;
  const row = await prisma.llmConfig.upsert({
    where: { workspaceId },
    update: {
      provider: input.provider,
      model: input.model ?? "",
      baseUrl: input.baseUrl ?? "",
      apiKeyEnc: apiKeyEnc ?? "",
    },
    create: {
      id: id("llm"),
      workspaceId,
      provider: input.provider,
      model: input.model ?? "",
      baseUrl: input.baseUrl ?? "",
      apiKeyEnc: apiKeyEnc ?? "",
    },
  });
  await audit({ workspaceId, actor, action: "llm.updated", targetType: "llm", targetId: row.id, metadata: { provider: input.provider } });
  return { provider: row.provider, model: row.model, baseUrl: row.baseUrl, hasKey: Boolean(row.apiKeyEnc) };
}

export async function createApiKey(workspaceId: string, actor: Actor, name: string, scopes: Scope[]) {
  requireManager(actor);
  const secret = `nr_${randomToken(24)}`;
  const row = await prisma.apiKey.create({
    data: {
      id: id("key"),
      workspaceId,
      userId: actor.id,
      name,
      prefix: secret.slice(0, 10),
      hash: sha256(secret),
      scopes,
    },
  });
  await audit({ workspaceId, actor, action: "api_key.created", targetType: "api_key", targetId: row.id, metadata: { scopes } });
  return { id: row.id, token: secret, prefix: row.prefix, scopes };
}

export async function listApiKeys(workspaceId: string) {
  return prisma.apiKey.findMany({
    where: { workspaceId, revokedAt: null },
    select: { id: true, name: true, prefix: true, scopes: true, lastUsedAt: true, createdAt: true },
  });
}

export async function revokeApiKey(workspaceId: string, keyId: string, actor: Actor) {
  await prisma.apiKey.updateMany({ where: { id: keyId, workspaceId }, data: { revokedAt: new Date() } });
  await audit({ workspaceId, actor, action: "api_key.revoked", targetType: "api_key", targetId: keyId });
}

export async function createWebhook(workspaceId: string, actor: Actor, url: string, events: string[]) {
  requireManager(actor);
  const allowed = new Set<string>(webhookEvents);
  if (events.some((event) => event !== "*" && !allowed.has(event))) {
    throw new DomainError("VALIDATION", "Choose a known event, or * for all of them.");
  }
  try {
    await assertEgressUrl(url, policyFor("webhook"));
  } catch (error) {
    const message = error instanceof Error ? error.message : "That webhook URL is not allowed.";
    throw new DomainError("VALIDATION", message, 400);
  }
  const secret = randomToken(24);
  const row = await prisma.webhookEndpoint.create({
    data: {
      id: id("wh"),
      workspaceId,
      url,
      events,
      secretEnc: encryptString(secret),
    },
  });
  await audit({ workspaceId, actor, action: "webhook.created", targetType: "webhook", targetId: row.id });
  return { id: row.id, secret, url, events };
}

export async function listWebhooks(workspaceId: string) {
  return prisma.webhookEndpoint.findMany({
    where: { workspaceId },
    select: { id: true, url: true, events: true, enabled: true, createdAt: true },
  });
}

export { postInclude };
