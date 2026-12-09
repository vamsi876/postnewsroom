import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@postnewsroom/db";
import { DomainError } from "./errors";
import { id } from "./ids";
import { chargeModel } from "./llm";
import { clearDemoMemory, demoAdapter, resetDemoLedger } from "./providers";
import { rateHit } from "./rate-limit";

describe("shared guards", () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("counts a rate limit in Redis", async () => {
    const key = `budget-test-${Date.now()}`;
    const first = await rateHit(key, 1, 60_000);
    const second = await rateHit(key, 1, 60_000);
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(false);
  });

  it("lets only one charge through the remaining budget", async () => {
    const workspace = await prisma.workspace.create({
      data: {
        id: id("ws"),
        name: "Budget desk",
        slug: `budget-${Date.now()}`,
        guardrail: { create: { id: id("grd"), dailyBudgetCents: 3 } },
      },
    });
    const results = await Promise.allSettled([chargeModel(workspace.id, 2, "a"), chargeModel(workspace.id, 2, "b")]);
    const fulfilled = results.filter((result) => result.status === "fulfilled");
    const rejected = results.filter((result) => result.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect((rejected[0] as PromiseRejectedResult).reason).toBeInstanceOf(DomainError);
    const spent = await prisma.usageLedger.aggregate({ where: { workspaceId: workspace.id }, _sum: { cents: true } });
    expect(spent._sum.cents).toBe(2);
  });

  it("finds a demo post that another process already created", async () => {
    await resetDemoLedger();
    const ctx = {
      text: "Shared ledger",
      idempotencyKey: `idem_${Date.now()}`,
      credentials: {},
      media: [],
      provider: "bluesky",
      handle: "demo",
      fetchImpl: fetch,
    };
    const created = await demoAdapter.create(ctx);
    clearDemoMemory();
    const found = await demoAdapter.findExisting(ctx);
    expect(found?.externalId).toBe(created.externalId);
    const again = await demoAdapter.create(ctx);
    expect(again.externalId).toBe(created.externalId);
  });
});
