import { prisma } from "@postnewsroom/db";
import type { Prisma } from "@postnewsroom/db";
import type { Actor } from "./actor";
import { id } from "./ids";

export async function audit(input: {
  workspaceId: string;
  actor: Actor;
  action: string;
  targetType: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  await prisma.auditLog.create({
    data: {
      id: id("aud"),
      workspaceId: input.workspaceId,
      actorType: input.actor.type,
      actorId: input.actor.id,
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId ?? "",
      metadata: (input.metadata ?? {}) as Prisma.InputJsonValue,
      ip: input.actor.ip ?? "",
    },
  });
}
