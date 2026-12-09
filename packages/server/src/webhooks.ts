import { createHmac } from "node:crypto";
import { prisma } from "@postnewsroom/db";
import type { Prisma } from "@postnewsroom/db";
import type { WebhookEvent } from "@postnewsroom/shared";
import { decryptString } from "./crypto";
import { EgressError, safeFetch } from "./egress";
import { id } from "./ids";

export async function enqueueWebhook(
  workspaceId: string,
  event: WebhookEvent,
  payload: Record<string, unknown>,
): Promise<void> {
  const hooks = await prisma.webhookEndpoint.findMany({
    where: { workspaceId, enabled: true },
  });
  const matching = hooks.filter((hook) => hook.events.includes(event) || hook.events.includes("*"));
  if (!matching.length) return;
  await prisma.webhookDelivery.createMany({
    data: matching.map((hook) => ({
      id: id("whd"),
      endpointId: hook.id,
      event,
      payload: { event, ...payload } as Prisma.InputJsonValue,
      status: "PENDING",
    })),
  });
}

export async function deliverPendingWebhooks(fetchImpl: typeof fetch = fetch, workspaceId?: string): Promise<number> {
  const stale = new Date(Date.now() - 2 * 60 * 1000);
  await prisma.webhookDelivery.updateMany({
    where: { status: "SENDING", updatedAt: { lt: stale }, attempts: { lt: 4 } },
    data: { status: "PENDING" },
  });
  const pending = await prisma.webhookDelivery.findMany({
    where: {
      status: "PENDING",
      attempts: { lt: 4 },
      ...(workspaceId ? { endpoint: { workspaceId } } : {}),
    },
    include: { endpoint: true },
    take: 25,
    orderBy: { createdAt: "asc" },
  });
  let sent = 0;
  for (const delivery of pending) {
    const claimed = await prisma.webhookDelivery.updateMany({
      where: { id: delivery.id, status: "PENDING" },
      data: { status: "SENDING", attempts: { increment: 1 } },
    });
    if (!claimed.count) continue;
    const attempts = delivery.attempts + 1;
    const body = JSON.stringify(delivery.payload);
    let secret = "";
    try {
      secret = decryptString(delivery.endpoint.secretEnc);
    } catch {
      secret = "";
    }
    if (!secret) {
      await prisma.webhookDelivery.update({
        where: { id: delivery.id },
        data: { status: "FAILED", lastError: "The signing secret could not be read." },
      });
      continue;
    }
    const signature = createHmac("sha256", secret).update(body).digest("hex");
    try {
      const response = await safeFetch(
        fetchImpl,
        delivery.endpoint.url,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-hub-signature-256": `sha256=${signature}`,
            "x-event-name": delivery.event,
            "x-event-id": delivery.id,
          },
          body,
          signal: AbortSignal.timeout(10_000),
        },
        "webhook",
      );
      if (response.ok) {
        await prisma.webhookDelivery.update({
          where: { id: delivery.id },
          data: { status: "DELIVERED", lastError: "" },
        });
        sent += 1;
      } else {
        await prisma.webhookDelivery.update({
          where: { id: delivery.id },
          data: { status: attempts >= 4 ? "FAILED" : "PENDING", lastError: `HTTP ${response.status}` },
        });
      }
    } catch (error) {
      const message = error instanceof EgressError ? error.message : error instanceof Error ? error.message : "delivery failed";
      await prisma.webhookDelivery.update({
        where: { id: delivery.id },
        data: { status: attempts >= 4 || error instanceof EgressError ? "FAILED" : "PENDING", lastError: message.slice(0, 300) },
      });
    }
  }
  return sent;
}

export function signWebhook(secret: string, body: string): string {
  return `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
}
