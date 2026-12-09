import { prisma } from "@postnewsroom/db";
import {
  decidePublishStep,
  explainAmbiguous,
  explainTooLong,
  explainUnverified,
  providerLength,
  providerSpec,
  retryDisposition,
  type ProviderId,
} from "@postnewsroom/shared";
import { audit } from "./audit";
import { systemActor, type Actor } from "./actor";
import { decryptJson } from "./crypto";
import { DomainError, ProviderRequestError } from "./errors";
import { notifyAdmins } from "./notify";
import { adapterFor, readMediaFiles, type ProviderAdapter } from "./providers";
import { enqueueWebhook } from "./webhooks";

const actor = systemActor(["read", "publish", "schedule"]);

type TargetRecord = NonNullable<Awaited<ReturnType<typeof loadTarget>>>;

async function loadTarget(targetId: string) {
  return prisma.postTarget.findUnique({
    where: { id: targetId },
    include: {
      account: true,
      post: { include: { variants: true, media: true, brand: { include: { workspace: { include: { guardrail: true } } } } } },
    },
  });
}

function textFor(target: TargetRecord): string {
  const variant = target.post.variants.find((item) => item.provider === target.provider);
  return variant?.body || target.post.body;
}

async function markAttention(
  target: TargetRecord,
  failure: { code: string; reason: string; fix: string },
  publishActor: Actor,
): Promise<{ status: "NEEDS_ATTENTION"; reason: string }> {
  await prisma.postTarget.update({
    where: { id: target.id },
    data: {
      status: "NEEDS_ATTENTION",
      errorCode: failure.code,
      lastError: failure.reason,
      suggestedFix: failure.fix,
    },
  });
  await rollupPost(target.postId);
  await audit({
    workspaceId: target.post.brand.workspaceId,
    actor: publishActor,
    action: "post.needs_attention",
    targetType: "post_target",
    targetId: target.id,
    metadata: { code: failure.code, reason: failure.reason, provider: target.provider },
  });
  await notifyAdmins({
    workspaceId: target.post.brand.workspaceId,
    kind: "post.needs_attention",
    title: `${providerSpec(target.provider)?.label ?? target.provider} needs a person`,
    body: failure.reason,
    href: `/desk/compose?post=${target.postId}`,
  });
  await enqueueWebhook(target.post.brand.workspaceId, "post.needs_attention", {
    postId: target.postId,
    targetId: target.id,
    provider: target.provider,
    reason: failure.reason,
    fix: failure.fix,
  });
  return { status: "NEEDS_ATTENTION", reason: failure.reason };
}

export async function rollupPost(postId: string): Promise<void> {
  const targets = await prisma.postTarget.findMany({ where: { postId } });
  if (!targets.length) return;
  let status = "SCHEDULED";
  if (targets.every((item) => item.status === "PUBLISHED")) status = "PUBLISHED";
  else if (targets.some((item) => item.status === "PUBLISHED")) status = "PARTIAL";
  else if (targets.some((item) => item.status === "NEEDS_ATTENTION")) status = "NEEDS_ATTENTION";
  else if (targets.some((item) => item.status === "PUBLISHING" || item.status === "QUEUED")) status = "PUBLISHING";
  await prisma.post.update({
    where: { id: postId },
    data: {
      status,
      publishedAt: status === "PUBLISHED" || status === "PARTIAL" ? new Date() : undefined,
    },
  });
}

export async function publishTarget(
  targetId: string,
  options?: { fetchImpl?: typeof fetch; actor?: Actor },
): Promise<{ status: string; permalink?: string; reason?: string; skipped?: boolean }> {
  const fetchImpl = options?.fetchImpl ?? fetch;
  const publishActor = options?.actor ?? actor;
  const target = await loadTarget(targetId);
  if (!target) throw new DomainError("NOT_FOUND", "Publish target not found.", 404);
  if (target.status === "PUBLISHED" && target.permalink) {
    return { status: "PUBLISHED", permalink: target.permalink, skipped: true };
  }
  const claimable = ["PENDING", "QUEUED", "PUBLISHING"];
  if (!claimable.includes(target.status)) {
    return { status: target.status, skipped: true, reason: target.lastError };
  }
  const claimed = await prisma.postTarget.updateMany({
    where: { id: targetId, status: { in: claimable } },
    data: { status: "PUBLISHING", attempts: { increment: 1 } },
  });
  if (!claimed.count) return { status: target.status, skipped: true };

  const fresh = await loadTarget(targetId);
  if (!fresh) throw new DomainError("NOT_FOUND", "Publish target disappeared.", 404);
  const adapter: ProviderAdapter = adapterFor(fresh.provider, fresh.account.isDemo);
  const text = textFor(fresh);
  const spec = providerSpec(fresh.provider);
  const length = providerLength(text, fresh.provider as ProviderId);
  if (spec && length > spec.limit) {
    return markAttention(fresh, explainTooLong(spec.label, length, spec.limit), publishActor);
  }
  const banned = (fresh.post.brand.workspace.guardrail?.bannedTopics ?? []).find((topic) =>
    topic.trim() && text.toLowerCase().includes(topic.trim().toLowerCase()),
  );
  if (banned) {
    return markAttention(
      fresh,
      {
        code: "BANNED_TOPIC",
        reason: `The draft mentions “${banned}”, which this workspace banned. Nothing was sent.`,
        fix: "Edit the draft. The old approval is cancelled when the text changes.",
      },
      publishActor,
    );
  }

  const credentials = fresh.account.isDemo ? {} : decryptJson(fresh.account.credentialsEnc);
  const approved = await prisma.approval.findFirst({
    where: { postId: fresh.postId, kind: "POST", status: "APPROVED", contentHash: fresh.post.contentHash },
  });
  if (!approved) {
    return markAttention(
      fresh,
      {
        code: "APPROVAL_REQUIRED",
        reason: "This exact draft has no approval, so nothing was sent.",
        fix: "Submit the current text for approval. An older approval does not cover an edit.",
      },
      publishActor,
    );
  }
  if (fresh.account.externalId && !credentials.externalId && !credentials.authorUrn) {
    credentials.externalId = fresh.account.externalId;
    if (fresh.provider === "linkedin") credentials.authorUrn = fresh.account.externalId;
  }
  let media: Awaited<ReturnType<typeof readMediaFiles>> = [];
  if (!fresh.account.isDemo && fresh.post.media.length) {
    media = await readMediaFiles(fresh.post.media);
  }
  const ctx = {
    text,
    idempotencyKey: fresh.idempotencyKey,
    credentials,
    media,
    provider: fresh.provider,
    handle: fresh.account.handle,
    fetchImpl,
  };

  try {
    let externalId = fresh.externalId;
    let permalink = fresh.permalink;
    const found = externalId ? null : await adapter.findExisting(ctx);
    const step = decidePublishStep({
      externalId,
      foundExisting: Boolean(found),
      createStartedAt: fresh.createStartedAt,
      canLookup: adapter.canLookup,
    });
    if (step === "stop_ambiguous") {
      return markAttention(fresh, explainAmbiguous(spec?.label ?? fresh.provider), publishActor);
    }
    if (found) {
      externalId = found.externalId;
      permalink = found.permalink;
      await prisma.postTarget.update({
        where: { id: fresh.id },
        data: { externalId, permalink },
      });
    }
    if (!externalId) {
      await prisma.postTarget.update({
        where: { id: fresh.id },
        data: { createStartedAt: new Date() },
      });
      try {
        const created = await adapter.create(ctx);
        externalId = created.externalId;
        permalink = created.permalink ?? "";
        await prisma.postTarget.update({
          where: { id: fresh.id },
          data: { externalId, permalink },
        });
      } catch (error) {
        const failure = error instanceof ProviderRequestError ? error.failure : explainAmbiguous(spec?.label ?? fresh.provider);
        return settleFailure(fresh, failure, adapter.canLookup, publishActor);
      }
    }

    const confirmed = await adapter.confirmLive({ ...ctx, externalId });
    const publicLink = confirmed.permalink || permalink;
    if (!confirmed.live || !publicLink) {
      return markAttention(fresh, explainUnverified(spec?.label ?? fresh.provider), publishActor);
    }
    const verifiedAt = new Date();
    await prisma.postTarget.update({
      where: { id: fresh.id },
      data: {
        status: "PUBLISHED",
        externalId: confirmed.externalId || externalId,
        permalink: publicLink,
        verifiedAt,
        publishedAt: verifiedAt,
        lastError: "",
        errorCode: "",
        suggestedFix: "",
      },
    });
    await rollupPost(fresh.postId);
    await audit({
      workspaceId: fresh.post.brand.workspaceId,
      actor: publishActor,
      action: "post.published",
      targetType: "post_target",
      targetId: fresh.id,
      metadata: {
        provider: fresh.provider,
        permalink: publicLink,
        externalId: confirmed.externalId || externalId,
        demo: fresh.account.isDemo,
      },
    });
    await enqueueWebhook(fresh.post.brand.workspaceId, "post.published", {
      postId: fresh.postId,
      targetId: fresh.id,
      provider: fresh.provider,
      permalink: publicLink,
      demo: fresh.account.isDemo,
    });
    return { status: "PUBLISHED", permalink: publicLink };
  } catch (error) {
    const failure =
      error instanceof ProviderRequestError
        ? error.failure
        : {
            code: "UPSTREAM",
            reason: error instanceof Error ? error.message : "The publisher failed.",
            fix: "Read the activity log, then retry only if no public post exists.",
            retry: "ambiguous" as const,
            reachedNetwork: true,
          };
    return settleFailure(fresh, failure, adapter.canLookup, publishActor);
  }
}

async function settleFailure(
  target: TargetRecord,
  failure: { code: string; reason: string; fix: string; retry: "safe" | "ambiguous" | "terminal"; reachedNetwork: boolean },
  canLookup: boolean,
  publishActor: Actor,
) {
  const disposition = retryDisposition({ retry: failure.retry, reachedNetwork: failure.reachedNetwork, canLookup });
  if (disposition === "requeue" && target.attempts < 4) {
    await prisma.postTarget.update({
      where: { id: target.id },
      data: {
        status: "QUEUED",
        createStartedAt: failure.reachedNetwork ? target.createStartedAt ?? new Date() : null,
        nextAttemptAt: new Date(Date.now() + backoffMs(target.attempts)),
        lastError: failure.reason,
        errorCode: failure.code,
        suggestedFix: failure.fix,
      },
    });
    return { status: "QUEUED" as const, reason: failure.reason };
  }
  if (failure.retry === "safe" && failure.reachedNetwork && !canLookup) {
    return markAttention(
      target,
      {
        ...failure,
        code: "AMBIGUOUS",
        reason: `${failure.reason} This network cannot be searched, so it was not sent again.`,
        fix: "Check the account. Retry only after you confirm the post is missing.",
      },
      publishActor,
    );
  }
  return markAttention(target, failure, publishActor);
}

function backoffMs(attempts: number): number {
  return Math.min(15 * 60 * 1000, 5_000 * 2 ** Math.max(0, attempts - 1));
}

export async function publishDue(now = new Date(), fetchImpl: typeof fetch = fetch, workspaceId?: string): Promise<number> {
  const stuckBefore = new Date(now.getTime() - 10 * 60 * 1000);
  await prisma.postTarget.updateMany({
    where: { status: "PUBLISHING", updatedAt: { lt: stuckBefore } },
    data: { status: "QUEUED" },
  });
  const due = await prisma.postTarget.findMany({
    where: {
      status: { in: ["PENDING", "QUEUED"] },
      OR: [{ nextAttemptAt: null }, { nextAttemptAt: { lte: now } }],
      post: {
        status: { in: ["SCHEDULED", "PUBLISHING", "PARTIAL", "NEEDS_ATTENTION"] },
        scheduledAt: { lte: now },
        ...(workspaceId ? { brand: { workspaceId } } : {}),
      },
    },
    take: 20,
    orderBy: { updatedAt: "asc" },
  });
  let count = 0;
  for (const target of due) {
    await publishTarget(target.id, { fetchImpl });
    count += 1;
  }
  return count;
}

export async function retryTarget(targetId: string, publishActor: Actor, fetchImpl: typeof fetch = fetch) {
  const target = await prisma.postTarget.findUnique({
    where: { id: targetId },
    include: { account: true, post: { include: { brand: true } } },
  });
  if (!target) throw new DomainError("NOT_FOUND", "Publish target not found.", 404);
  const adapter = adapterFor(target.provider, target.account.isDemo);
  if (!target.externalId && target.createStartedAt && !adapter.canLookup) {
    throw new DomainError(
      "AMBIGUOUS",
      explainAmbiguous(providerSpec(target.provider)?.label ?? target.provider).reason,
      409,
    );
  }
  await prisma.postTarget.update({
    where: { id: targetId },
    data: { status: "QUEUED", nextAttemptAt: new Date(), lastError: "", suggestedFix: "" },
  });
  await prisma.post.update({ where: { id: target.postId }, data: { status: "SCHEDULED" } });
  return publishTarget(targetId, { fetchImpl, actor: publishActor });
}
