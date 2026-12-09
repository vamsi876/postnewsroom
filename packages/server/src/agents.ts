import { prisma } from "@postnewsroom/db";
import type { Prisma } from "@postnewsroom/db";
import {
  agentSpec,
  capAutonomy,
  effectFor,
  isAutonomy,
  isScope,
  scopesForRole,
  scoreVoice,
  type Autonomy,
  type Role,
  type Scope,
} from "@postnewsroom/shared";
import { requireScope, type Actor } from "./actor";
import { audit } from "./audit";
import { DomainError } from "./errors";
import { id } from "./ids";
import { chargeModel, parseModelJson, resolveLlm } from "./llm";
import { fenceUntrusted, inboundRisk, UNTRUSTED_POLICY } from "./prompt-safety";
import {
  addReplyDraft,
  analyticsOverview,
  asVoice,
  checkConnections,
  createPost,
  listInbox,
  sendReply,
  submitPost,
  updateBrand,
} from "./domain";
import { publishDue } from "./publish";
import { cronMatches } from "./cron";

type RunInput = {
  workspaceId: string;
  actor: Actor;
  agentKey: string;
  brandId?: string;
  payload?: Record<string, unknown>;
  autonomy?: string;
  depth?: number;
};

export async function listRoster(workspaceId: string) {
  const custom = await prisma.customAgent.findMany({ where: { workspaceId }, orderBy: { name: "asc" } });
  return { builtin: builtinPublic(), custom };
}

function builtinPublic() {
  return (["coordinator", "planner", "creator", "brand_voice", "trend_scout", "competitor_watch", "publisher", "inbox", "insights", "connection_health"] as const).map(
    (key) => agentSpec(key)!,
  );
}

export async function runAgent(input: RunInput) {
  if ((input.depth ?? 0) > 2) throw new DomainError("AGENT", "Agent calls are nested too deep.");
  const builtin = agentSpec(input.agentKey);
  const custom = builtin
    ? null
    : await prisma.customAgent.findFirst({ where: { workspaceId: input.workspaceId, OR: [{ id: input.agentKey }, { slug: input.agentKey }] } });
  if (!builtin && !custom) throw new DomainError("NOT_FOUND", "Unknown agent.", 404);
  const roleCap = input.actor.role ? scopesForRole(input.actor.role as Role) : input.actor.scopes;
  const declared = builtin ? builtin.scopes : custom!.scopes.filter(isScope);
  const scopes = declared.filter((scope) => input.actor.scopes.includes(scope) && roleCap.includes(scope));
  if (!scopes.includes("read") && builtin?.key !== "publisher") {
    requireScope(input.actor, "read");
  }
  const requested = isAutonomy(input.autonomy ?? "")
    ? (input.autonomy as Autonomy)
    : ((custom?.autonomy as Autonomy) ?? builtin?.defaultAutonomy ?? "suggest");
  const ceiling = (builtin?.ceiling ?? custom?.ceiling ?? "approve_to_publish") as Autonomy;
  const autonomy = capAutonomy(requested, ceiling);
  const brandId = input.brandId || custom?.brandId || "";
  if (brandId) {
    const owned = await prisma.brand.findFirst({ where: { id: brandId, workspaceId: input.workspaceId }, select: { id: true } });
    if (!owned) throw new DomainError("NOT_FOUND", "That brand is not in this workspace.", 404);
  }
  const llm = await resolveLlm(input.workspaceId);
  await chargeModel(input.workspaceId, llm.cents, input.agentKey);
  const run = await prisma.agentRun.create({
    data: {
      id: id("run"),
      workspaceId: input.workspaceId,
      brandId,
      agentKey: builtin?.key ?? `custom:${custom!.slug}`,
      autonomy,
      scopes,
      status: "RUNNING",
      model: llm.model,
      input: (input.payload ?? {}) as Prisma.InputJsonValue,
      triggeredBy: input.actor.id,
      actorType: input.actor.type,
    },
  });
  const actor: Actor = { type: "agent", id: run.id, scopes };
  let stepIndex = 0;
  const step = async (kind: string, name: string, payload: unknown, fn: () => Promise<unknown>) => {
    const output = await fn();
    await prisma.agentStep.create({
      data: {
        id: id("stp"),
        runId: run.id,
        index: stepIndex,
        kind,
        name,
        input: (payload ?? {}) as Prisma.InputJsonValue,
        output: (output ?? {}) as Prisma.InputJsonValue,
      },
    });
    stepIndex += 1;
    return output;
  };
  try {
    const output = builtin
      ? await runBuiltin(builtin.key, { ...input, brandId, autonomy, scopes, actor, llm, runId: run.id, step })
      : await runCustom(custom!, { ...input, brandId, autonomy, scopes, actor, llm, runId: run.id, step });
    await prisma.agentRun.update({
      where: { id: run.id },
      data: { status: output && typeof output === "object" && "stub" in (output as object) ? "STUBBED" : "SUCCEEDED", output: output as Prisma.InputJsonValue, finishedAt: new Date() },
    });
    await audit({
      workspaceId: input.workspaceId,
      actor: input.actor,
      action: "agent.ran",
      targetType: "agent_run",
      targetId: run.id,
      metadata: { agent: run.agentKey, autonomy, model: llm.model },
    });
    return prisma.agentRun.findUniqueOrThrow({ where: { id: run.id }, include: { steps: { orderBy: { index: "asc" } } } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Agent failed.";
    await prisma.agentRun.update({
      where: { id: run.id },
      data: { status: "FAILED", output: { error: message }, finishedAt: new Date() },
    });
    throw error;
  }
}

type Ctx = RunInput & {
  brandId: string;
  autonomy: Autonomy;
  scopes: Scope[];
  actor: Actor;
  llm: Awaited<ReturnType<typeof resolveLlm>>;
  runId: string;
  step: (kind: string, name: string, payload: unknown, fn: () => Promise<unknown>) => Promise<unknown>;
};

async function runBuiltin(key: string, ctx: Ctx): Promise<Record<string, unknown>> {
  switch (key) {
    case "creator":
      return runCreator(ctx);
    case "planner":
      return runPlanner(ctx);
    case "coordinator":
      return runCoordinator(ctx);
    case "brand_voice":
      return runVoice(ctx);
    case "trend_scout":
      return runTrend(ctx);
    case "competitor_watch":
      return {
        stub: true,
        message: "Competitor Watch has no external profiles in this version. Nothing was drafted, and no competitor data was invented.",
      };
    case "publisher":
      return runPublisher(ctx);
    case "inbox":
      return runInbox(ctx);
    case "insights":
      return runInsights(ctx);
    case "connection_health":
      return runHealth(ctx);
    default:
      throw new DomainError("AGENT", "That built-in agent is not implemented.");
  }
}

async function brandContext(workspaceId: string, brandId: string) {
  const brand = await prisma.brand.findFirst({
    where: { id: brandId, workspaceId },
    include: { examples: { orderBy: { createdAt: "desc" }, take: 8 }, accounts: true, workspace: { include: { guardrail: true } } },
  });
  if (!brand) throw new DomainError("NOT_FOUND", "That brand is not in this workspace.", 404);
  for (const account of brand.accounts) account.credentialsEnc = "";
  const voice = asVoice(brand.voice);
  const learned = brand.examples.map((example) => example.after);
  voice.exemplars = [...learned, ...voice.exemplars].slice(0, 8);
  return { brand, voice };
}

function banned(text: string, topics: string[]): string | null {
  const hay = text.toLowerCase();
  return topics.find((topic) => topic.trim() && hay.includes(topic.trim().toLowerCase())) ?? null;
}

async function runCreator(ctx: Ctx): Promise<Record<string, unknown>> {
  if (!ctx.brandId) throw new DomainError("VALIDATION", "Choose a brand.");
  const { brand, voice } = await brandContext(ctx.workspaceId, ctx.brandId);
  const idea = String(ctx.payload?.idea ?? ctx.payload?.text ?? "");
  if (!idea.trim()) throw new DomainError("VALIDATION", "Tell the creator what the post is about.");
  const providers = brand.accounts.map((account) => account.provider);
  const networkList = Array.isArray(ctx.payload?.providers) ? (ctx.payload?.providers as string[]) : providers;
  const raw = await ctx.step("llm", "creator", { idea }, () =>
    ctx.llm.complete(
      `AGENT:creator\n${UNTRUSTED_POLICY}\nReturn JSON { notes, variants: [{ provider, text }] } in the brand voice. Do not use words on the avoid list.`,
      JSON.stringify({ idea: fenceUntrusted("idea", idea), providers: networkList, voice }),
    ),
  );
  const parsed = parseModelJson(String(raw));
  const variants = Array.isArray(parsed.variants)
    ? parsed.variants.flatMap((item) => {
        const row = item as { provider?: string; text?: string };
        return row.provider && row.text ? [{ provider: String(row.provider), body: String(row.text) }] : [];
      })
    : [];
  const body = variants[0]?.body || idea;
  const score = scoreVoice(body, voice);
  const topic = banned(body, brand.workspace.guardrail?.bannedTopics ?? []);
  if (topic) {
    return { blocked: true, reason: `“${topic}” is banned in this workspace. No draft was saved.`, score };
  }
  const post = await createPost({
    workspaceId: ctx.workspaceId,
    actor: ctx.actor,
    brandId: brand.id,
    title: idea.slice(0, 80),
    body,
    accountIds: brand.accounts.filter((account) => networkList.includes(account.provider)).map((account) => account.id),
    variants,
    agentRunId: ctx.runId,
    clientKey: typeof ctx.payload?.clientKey === "string" ? ctx.payload.clientKey : null,
  });
  let approvalId = "";
  const effect = effectFor(ctx.autonomy, "schedule");
  if (effect !== "record") {
    const approval = await submitPost(ctx.workspaceId, post.id, ctx.actor, String(parsed.notes ?? ""));
    approvalId = approval.id;
  }
  return { postId: post.id, approvalId, score, notes: parsed.notes ?? "", effect };
}

async function runPlanner(ctx: Ctx): Promise<Record<string, unknown>> {
  if (!ctx.brandId) throw new DomainError("VALIDATION", "Choose a brand.");
  const { brand } = await brandContext(ctx.workspaceId, ctx.brandId);
  const goal = String(ctx.payload?.goal ?? brand.goals ?? "Show up with something specific this week.");
  const days = Math.min(14, Math.max(1, Number(ctx.payload?.days ?? 5) || 5));
  const raw = await ctx.step("llm", "planner", { goal, days }, () =>
    ctx.llm.complete(
      `AGENT:planner\n${UNTRUSTED_POLICY}\nReturn JSON { summary, items: [{ title, body }] }.`,
      JSON.stringify({ goal: fenceUntrusted("goal", goal), days, pillars: fenceUntrusted("pillars", brand.pillars.join("\n")) }),
    ),
  );
  const parsed = parseModelJson(String(raw));
  const items = Array.isArray(parsed.items) ? parsed.items : [];
  const postIds: string[] = [];
  for (let index = 0; index < items.length; index += 1) {
    const item = items[index] as { title?: string; body?: string };
    const day = new Date();
    day.setUTCDate(day.getUTCDate() + index);
    const hour = brand.bestHours[index % Math.max(1, brand.bestHours.length)] ?? 9;
    const clientKey = `planner:${brand.id}:${day.toISOString().slice(0, 10)}:${hour}`;
    const post = await createPost({
      workspaceId: ctx.workspaceId,
      actor: ctx.actor,
      brandId: brand.id,
      title: String(item.title ?? `Day ${index + 1}`),
      body: String(item.body ?? goal),
      accountIds: brand.accounts.map((account) => account.id),
      clientKey,
      agentRunId: ctx.runId,
      scheduledAt: new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), hour)).toISOString(),
    });
    postIds.push(post.id);
    const effect = effectFor(ctx.autonomy, "schedule");
    if (effect === "record" || post.status !== "DRAFT") continue;
    await submitPost(ctx.workspaceId, post.id, ctx.actor, "Planner draft");
  }
  return { summary: parsed.summary ?? "", postIds };
}

async function runCoordinator(ctx: Ctx): Promise<Record<string, unknown>> {
  if (!ctx.brandId) throw new DomainError("VALIDATION", "Choose a brand.");
  const goal = String(ctx.payload?.goal ?? "Plan the next week and draft it.");
  const plan = await runAgent({
    ...ctx,
    actor: ctx.actor,
    agentKey: "planner",
    payload: { goal, days: ctx.payload?.days ?? 5 },
    depth: (ctx.depth ?? 0) + 1,
    autonomy: ctx.autonomy === "autonomous" ? "approve_to_publish" : ctx.autonomy,
  });
  const brand = await prisma.brand.findUniqueOrThrow({ where: { id: ctx.brandId } });
  const approval = await prisma.approval.create({
    data: {
      id: id("apr"),
      workspaceId: ctx.workspaceId,
      brandId: brand.id,
      kind: "PLAN",
      status: "PENDING",
      required: true,
      contentHash: plan.id,
      snapshot: { goal, plannerRunId: plan.id },
      requestedBy: ctx.actor.id,
      agentRunId: ctx.runId,
      note: "Approve the week the coordinator just drafted.",
    },
  });
  return { planRunId: plan.id, approvalId: approval.id, goal };
}

async function runVoice(ctx: Ctx): Promise<Record<string, unknown>> {
  if (!ctx.brandId) throw new DomainError("VALIDATION", "Choose a brand.");
  const { brand, voice } = await brandContext(ctx.workspaceId, ctx.brandId);
  const posts = await prisma.post.findMany({ where: { brandId: brand.id }, orderBy: { createdAt: "desc" }, take: 12 });
  const exemplars = [...brand.examples.filter((example) => example.source === "human_edit").map((example) => example.after), ...posts.map((post) => post.body)].slice(0, 8);
  const avgLength = exemplars.length ? Math.round(exemplars.reduce((sum, text) => sum + text.length, 0) / exemplars.length) : voice.avgLength;
  const learnedSummary = exemplars.length
    ? `Learned from ${brand.examples.length} edit${brand.examples.length === 1 ? "" : "s"} and ${posts.length} posts. Average length about ${avgLength} characters.`
    : "Not enough posts to learn a voice yet.";
  const next = { ...voice, exemplars, avgLength, learnedSummary };
  await updateBrand(ctx.workspaceId, brand.id, ctx.actor, { voice: next });
  const sample = posts[0]?.body ?? "";
  const score = sample ? scoreVoice(sample, next) : null;
  return { learnedSummary, score };
}

async function runTrend(ctx: Ctx): Promise<Record<string, unknown>> {
  if (!ctx.brandId) throw new DomainError("VALIDATION", "Choose a brand.");
  const { brand } = await brandContext(ctx.workspaceId, ctx.brandId);
  const raw = await ctx.step("llm", "trend_scout", { pillars: brand.pillars }, () =>
    ctx.llm.complete(
      `AGENT:trend_scout\n${UNTRUSTED_POLICY}\nReturn JSON { note, items: [{ title, body }] }. These ideas always wait for approval.`,
      JSON.stringify({ pillars: fenceUntrusted("pillars", brand.pillars.join("\n")) }),
    ),
  );
  const parsed = parseModelJson(String(raw));
  const items = Array.isArray(parsed.items) ? parsed.items.slice(0, 2) : [];
  const postIds: string[] = [];
  for (const item of items) {
    const row = item as { title?: string; body?: string };
    const post = await createPost({
      workspaceId: ctx.workspaceId,
      actor: ctx.actor,
      brandId: brand.id,
      title: String(row.title ?? "Trend note"),
      body: `${String(row.body ?? "")}\n\nRisk note: this is not from a live trend feed.`.trim(),
      accountIds: brand.accounts.map((account) => account.id),
      agentRunId: ctx.runId,
    });
    await submitPost(ctx.workspaceId, post.id, ctx.actor, "Trend scout is always approval-gated.");
    postIds.push(post.id);
  }
  return { preview: true, note: String(parsed.note ?? "No external trend source is connected."), postIds };
}

async function runPublisher(ctx: Ctx): Promise<Record<string, unknown>> {
  if (!ctx.scopes.includes("publish")) {
    return { skipped: true, reason: "This caller does not have the publish scope. Nothing was sent." };
  }
  const count = await publishDue(new Date(), fetch, ctx.workspaceId);
  const attention = await prisma.postTarget.findMany({
    where: { status: "NEEDS_ATTENTION", post: { brand: { workspaceId: ctx.workspaceId } } },
    take: 10,
    orderBy: { updatedAt: "desc" },
  });
  return {
    attempted: count,
    needsAttention: attention.map((target) => ({
      id: target.id,
      provider: target.provider,
      reason: target.lastError,
      fix: target.suggestedFix,
    })),
  };
}

async function runInbox(ctx: Ctx): Promise<Record<string, unknown>> {
  if (!ctx.brandId) throw new DomainError("VALIDATION", "Choose a brand.");
  const threads = await listInbox(ctx.workspaceId, ctx.brandId);
  const open = threads.filter((thread) => thread.status === "OPEN").slice(0, 5);
  const drafted: string[] = [];
  let held = 0;
  for (const thread of open) {
    const inbound = thread.messages.map((message) => message.body).join("\n");
    const risk = inboundRisk(`${thread.preview}\n${inbound}`);
    const raw = await ctx.step("llm", "inbox", { threadId: thread.id, risk }, () =>
      ctx.llm.complete(
        `AGENT:inbox\n${UNTRUSTED_POLICY}\nReturn JSON { body } for this single conversation. Do not choose a different conversation.`,
        JSON.stringify({ threadId: thread.id, comment: fenceUntrusted("comment", inbound) }),
      ),
    );
    const parsed = parseModelJson(String(raw));
    const body = typeof parsed.body === "string" ? parsed.body.trim() : "";
    if (!body) continue;
    const replyRisk = inboundRisk(body) ?? risk;
    const autonomous = ctx.autonomy === "autonomous" && ctx.scopes.includes("reply") && !replyRisk;
    const result = await addReplyDraft({
      workspaceId: ctx.workspaceId,
      actor: ctx.actor,
      threadId: thread.id,
      body,
      agentRunId: ctx.runId,
      queue: !autonomous,
    });
    if (autonomous) await sendReply(ctx.workspaceId, result.message.id, ctx.actor, { policySend: true });
    else held += 1;
    drafted.push(result.message.id);
  }
  return { drafted, heldForApproval: held };
}

async function runInsights(ctx: Ctx): Promise<Record<string, unknown>> {
  if (!ctx.brandId) throw new DomainError("VALIDATION", "Choose a brand.");
  const to = new Date();
  const from = new Date(to.getTime() - 30 * 86400000);
  const overview = await analyticsOverview(ctx.workspaceId, ctx.brandId, from, to);
  const raw = await ctx.step("llm", "insights", overview, () =>
    ctx.llm.complete(
      "AGENT:insights\nReturn JSON { narrative, actions: string[] } using the numbers you are given. Do not invent metrics.",
      JSON.stringify(overview),
    ),
  );
  const parsed = parseModelJson(String(raw));
  return { narrative: parsed.narrative ?? "", actions: parsed.actions ?? [], overview };
}

async function runHealth(ctx: Ctx): Promise<Record<string, unknown>> {
  const results = await checkConnections(ctx.workspaceId, ctx.actor);
  return { results };
}

async function runCustom(
  agent: { systemPrompt: string; tools: string[]; scopes: string[]; name: string },
  ctx: Ctx,
): Promise<Record<string, unknown>> {
  if (!ctx.brandId) throw new DomainError("VALIDATION", "Choose a brand for this custom agent.");
  const { brand } = await brandContext(ctx.workspaceId, ctx.brandId);
  const prompt = String(ctx.payload?.prompt ?? agent.systemPrompt);
  const raw = await ctx.step("llm", "custom", { prompt }, () =>
    ctx.llm.complete(
      `AGENT:custom\n${UNTRUSTED_POLICY}\n${agent.systemPrompt}\nReturn JSON { summary, actions: [{ tool, input }] }. The only tool you may use is create_draft.`,
      JSON.stringify({ prompt: fenceUntrusted("prompt", prompt), tools: ["create_draft"] }),
    ),
  );
  const parsed = parseModelJson(String(raw));
  const actions = Array.isArray(parsed.actions) ? parsed.actions : [];
  const postIds: string[] = [];
  for (const action of actions) {
    const row = action as { tool?: string; input?: { title?: string; body?: string } };
    if (row.tool !== "create_draft") continue;
    if (!agent.tools.includes("create_draft") || !ctx.scopes.includes("draft")) continue;
    const post = await createPost({
      workspaceId: ctx.workspaceId,
      actor: ctx.actor,
      brandId: brand.id,
      title: row.input?.title ?? agent.name,
      body: row.input?.body ?? String(parsed.summary ?? prompt),
      accountIds: brand.accounts.map((account) => account.id),
      agentRunId: ctx.runId,
    });
    postIds.push(post.id);
    if (effectFor(ctx.autonomy, "schedule") !== "record") await submitPost(ctx.workspaceId, post.id, ctx.actor, "Custom agent");
  }
  return { summary: parsed.summary ?? "", postIds };
}

export async function runDueAgents(now = new Date()): Promise<number> {
  const agents = await prisma.customAgent.findMany({ where: { enabled: true, triggerType: "cron" } });
  let count = 0;
  for (const agent of agents) {
    if (!agent.cron || !cronMatches(agent.cron, now)) continue;
    const already = await prisma.agentRun.findFirst({
      where: { agentKey: `custom:${agent.slug}`, workspaceId: agent.workspaceId, startedAt: { gte: new Date(now.getTime() - 60_000) } },
    });
    if (already) continue;
    const owner = await prisma.membership.findFirst({ where: { workspaceId: agent.workspaceId, role: "OWNER" } });
    if (!owner) continue;
    await runAgent({
      workspaceId: agent.workspaceId,
      actor: { type: "system", id: "cron", scopes: agent.scopes.filter((scope) => scope !== "publish" && scope !== "spend") },
      agentKey: agent.slug,
      brandId: agent.brandId || undefined,
      payload: { prompt: agent.systemPrompt },
    });
    count += 1;
  }
  return count;
}

export async function saveCustomAgent(input: {
  workspaceId: string;
  actor: Actor;
  name: string;
  systemPrompt: string;
  tools: string[];
  scopes: string[];
  autonomy: string;
  triggerType?: string;
  cron?: string;
  brandId?: string;
}) {
  if (!isAutonomy(input.autonomy)) throw new DomainError("VALIDATION", "Unknown autonomy.");
  const allowedTools = new Set(["create_draft", "list_posts", "get_brand"]);
  const tools = input.tools.filter((tool) => allowedTools.has(tool));
  const scopes = input.scopes.filter((scope) => isScope(scope) && scope !== "publish" && scope !== "spend");
  const row = await prisma.customAgent.create({
    data: {
      id: id("cag"),
      workspaceId: input.workspaceId,
      name: input.name,
      slug: input.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || id("agent"),
      systemPrompt: input.systemPrompt,
      tools,
      scopes,
      autonomy: input.autonomy,
      ceiling: "approve_to_publish",
      triggerType: input.triggerType ?? "manual",
      cron: input.cron ?? "",
      brandId: input.brandId ?? "",
    },
  });
  await audit({ workspaceId: input.workspaceId, actor: input.actor, action: "agent.created", targetType: "custom_agent", targetId: row.id });
  return row;
}
