import { prisma } from "@postnewsroom/db";
import { id } from "./ids";

export async function notifyAdmins(input: {
  workspaceId: string;
  kind: string;
  title: string;
  body: string;
  href?: string;
}): Promise<number> {
  const members = await prisma.membership.findMany({
    where: { workspaceId: input.workspaceId, role: { in: ["OWNER", "ADMIN"] } },
  });
  if (!members.length) return 0;
  await prisma.notification.createMany({
    data: members.map((member) => ({
      id: id("ntf"),
      workspaceId: input.workspaceId,
      userId: member.userId,
      kind: input.kind,
      title: input.title,
      body: input.body,
      href: input.href ?? "",
    })),
  });
  return members.length;
}
