import { createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { contentHash } from "@postnewsroom/shared";

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

const prisma = new PrismaClient();

function day(offset: number, hour: number): Date {
  const date = new Date();
  date.setUTCHours(hour, 15, 0, 0);
  date.setUTCDate(date.getUTCDate() + offset);
  return date;
}

async function main() {
  const passwordHash = await bcrypt.hash("pilot-demo", 10);
  const ava = await prisma.user.upsert({
    where: { email: "ava@northwind.studio" },
    update: { name: "Ava Raman" },
    create: { id: "usr_ava", email: "ava@northwind.studio", name: "Ava Raman", passwordHash },
  });
  const leo = await prisma.user.upsert({
    where: { email: "leo@northwind.studio" },
    update: { name: "Leo Park" },
    create: { id: "usr_leo", email: "leo@northwind.studio", name: "Leo Park", passwordHash },
  });

  const voice = {
    tone: "warm, specific, a little dry",
    principles: ["name the farm", "one sensory detail", "no hype"],
    avoid: ["unlock", "game-changer", "you will not believe"],
    exemplars: ["The Yirgacheffe landed still warm. Stone fruit, then cocoa."],
    avgLength: 140,
    learnedSummary: "Learned from the roaster’s own posts: short, sensory, names the lot.",
  };

  await prisma.workspace.upsert({
    where: { slug: "northwind" },
    update: { name: "Northwind Studio" },
    create: { id: "ws_northwind", name: "Northwind Studio", slug: "northwind" },
  });
  await prisma.membership.upsert({
    where: { workspaceId_userId: { workspaceId: "ws_northwind", userId: ava.id } },
    update: {},
    create: { id: "mem_ava", workspaceId: "ws_northwind", userId: ava.id, role: "OWNER" },
  });
  await prisma.membership.upsert({
    where: { workspaceId_userId: { workspaceId: "ws_northwind", userId: leo.id } },
    update: {},
    create: { id: "mem_leo", workspaceId: "ws_northwind", userId: leo.id, role: "ANALYST" },
  });
  await prisma.guardrail.upsert({
    where: { workspaceId: "ws_northwind" },
    update: {},
    create: {
      id: "grd_northwind",
      workspaceId: "ws_northwind",
      bannedTopics: ["game-changer", "unlock"],
      maxPostsPerDay: 8,
      maxRepliesPerHour: 12,
      dailyBudgetCents: 500,
      quietHoursStart: 21,
      quietHoursEnd: 7,
    },
  });
  await prisma.llmConfig.upsert({
    where: { workspaceId: "ws_northwind" },
    update: {},
    create: { id: "llm_northwind", workspaceId: "ws_northwind", provider: "demo", model: "demo" },
  });

  await prisma.brand.upsert({
    where: { workspaceId_slug: { workspaceId: "ws_northwind", slug: "northwind-coffee" } },
    update: {},
    create: {
      id: "br_coffee",
      workspaceId: "ws_northwind",
      name: "Northwind Coffee",
      slug: "northwind-coffee",
      description: "A Portland roaster. The flagship desk.",
      timezone: "America/Los_Angeles",
      pillars: ["the lot", "the cup", "the people"],
      goals: "Keep the week specific. Name the farm. Do not sound like an ad.",
      bestHours: [9, 15],
      voice,
    },
  });
  await prisma.brand.upsert({
    where: { workspaceId_slug: { workspaceId: "ws_northwind", slug: "northwind-labs" } },
    update: {},
    create: {
      id: "br_labs",
      workspaceId: "ws_northwind",
      name: "Northwind Labs",
      slug: "northwind-labs",
      description: "The coffee-science desk.",
      timezone: "America/Los_Angeles",
      pillars: ["a measurement", "a method"],
      goals: "One useful note a week for people who already know how to brew.",
      voice: { ...voice, tone: "plain and precise" },
    },
  });

  const wires = [
    ["acc_bsky", "bluesky", "northwind.demo", "HEALTHY", "Demo wire. Publishing stays on this server."],
    ["acc_masto", "mastodon", "northwind.demo", "HEALTHY", "Demo wire. Publishing stays on this server."],
    ["acc_x", "x", "northwind", "HEALTHY", "Demo wire. Publishing stays on this server."],
    ["acc_li", "linkedin", "northwind-coffee", "EXPIRING", "The token expires in 3 days. Reconnect it. This warning goes to every admin, not only the owner."],
    ["acc_ig", "instagram", "northwind.coffee", "DISCONNECTED", "Instagram rejected the last check. Reconnect before the Thursday slot. Nothing will publish in silence."],
  ] as const;
  for (const [id, provider, handle, health, detail] of wires) {
    await prisma.socialAccount.upsert({
      where: { id },
      update: {},
      create: {
        id,
        brandId: "br_coffee",
        provider,
        handle,
        displayName: "Northwind Coffee",
        status: "DEMO",
        health,
        healthDetail: detail,
        isDemo: true,
        externalId: `demo:${provider}:${handle}`,
        tokenExpiresAt: health === "EXPIRING" ? day(3, 12) : null,
      },
    });
  }

  const stories: {
    id: string;
    title: string;
    body: string;
    offset: number;
    hour: number;
    status: string;
    accounts: string[];
  }[] = [
    {
      id: "post_guji",
      title: "Guji, still warm",
      body: "The Guji lot landed still warm from the roaster. Stone fruit first, then a cocoa finish that sticks around. On bar this week as a pour-over.",
      offset: -6,
      hour: 15,
      status: "PUBLISHED",
      accounts: ["acc_bsky", "acc_x"],
    },
    {
      id: "post_blend",
      title: "The blend we paused",
      body: "We stopped selling the house blend for a month. Nobody noticed the name. Everybody noticed the cup.",
      offset: -3,
      hour: 9,
      status: "PUBLISHED",
      accounts: ["acc_bsky", "acc_li"],
    },
    {
      id: "post_barley",
      title: "Barley, orange, salt",
      body: "New winter drink: barley espresso, orange peel, a pinch of salt. It is not a latte. It is closer to a fireside.",
      offset: 1,
      hour: 15,
      status: "SCHEDULED",
      accounts: ["acc_bsky", "acc_masto"],
    },
    {
      id: "post_hiring",
      title: "Weekday opener",
      body: "Hiring a weekday opener. Four shifts, one menu, no secret handshake. The note is on the door and in this post.",
      offset: 2,
      hour: 9,
      status: "PENDING_APPROVAL",
      accounts: ["acc_li"],
    },
    {
      id: "post_tiktok",
      title: "The loud cut",
      body: "You will not believe this barley espresso.",
      offset: 0,
      hour: 18,
      status: "NEEDS_ATTENTION",
      accounts: ["acc_ig"],
    },
  ];

  for (const story of stories) {
    const variants = story.accounts.map((accountId) => {
      const provider = wires.find((wire) => wire[0] === accountId)?.[1] ?? "bluesky";
      const body = provider === "x" ? story.body.split(".").slice(0, 2).join(".").trim() + "." : story.body;
      return { provider, body };
    });
    const hash = contentHash({
      body: story.body,
      variants,
      mediaIds: [],
      accountIds: story.accounts,
    });
    await prisma.post.upsert({
      where: { id: story.id },
      update: {},
      create: {
        id: story.id,
        brandId: "br_coffee",
        authorId: ava.id,
        title: story.title,
        body: story.body,
        contentHash: hash,
        status: story.status,
        accountIds: story.accounts,
        scheduledAt: day(story.offset, story.hour),
        publishedAt: story.status === "PUBLISHED" ? day(story.offset, story.hour) : null,
        variants: { create: variants.map((variant, index) => ({ id: `${story.id}_v${index}`, ...variant })) },
      },
    });
    for (const accountId of story.accounts) {
      const provider = wires.find((wire) => wire[0] === accountId)?.[1] ?? "bluesky";
      const published = story.status === "PUBLISHED";
      const needs = story.status === "NEEDS_ATTENTION";
      const targetId = `${story.id}_${accountId}`;
      await prisma.postTarget.upsert({
        where: { id: targetId },
        update: {},
        create: {
          id: targetId,
          postId: story.id,
          accountId,
          provider,
          status: published ? "PUBLISHED" : needs ? "NEEDS_ATTENTION" : "PENDING",
          idempotencyKey: `idem_${targetId}`,
          externalId: published ? `demo_idem_${targetId}` : "",
          permalink: published ? `https://demo.social/${provider}/demo_idem_${targetId}` : "",
          verifiedAt: published ? day(story.offset, story.hour) : null,
          publishedAt: published ? day(story.offset, story.hour) : null,
          lastError: needs
            ? "Instagram never returned a public link, so this post is not marked published."
            : "",
          suggestedFix: needs
            ? "Open the account and check drafts. Retry only confirms a saved id. It will not create a second post."
            : "",
          errorCode: needs ? "UNVERIFIED" : "",
          createStartedAt: needs ? day(0, 17) : null,
        },
      });
    }
    if (story.status === "SCHEDULED" || story.status === "PUBLISHED") {
      await prisma.approval.upsert({
        where: { id: `apr_seed_${story.id}` },
        update: {},
        create: {
          id: `apr_seed_${story.id}`,
          workspaceId: "ws_northwind",
          brandId: "br_coffee",
          kind: "POST",
          status: "APPROVED",
          required: true,
          postId: story.id,
          contentHash: hash,
          snapshot: { title: story.title },
          requestedBy: ava.id,
          decidedBy: ava.id,
          decidedAt: day(story.offset, story.hour),
          note: "Seeded as already approved for this exact text.",
        },
      });
    }
  }

  await prisma.approval.upsert({
    where: { id: "apr_hiring" },
    update: {},
    create: {
      id: "apr_hiring",
      workspaceId: "ws_northwind",
      brandId: "br_coffee",
      kind: "POST",
      status: "PENDING",
      required: true,
      postId: "post_hiring",
      contentHash: (
        await prisma.post.findUniqueOrThrow({ where: { id: "post_hiring" } })
      ).contentHash,
      snapshot: { title: "Weekday opener" },
      requestedBy: "run_writer",
      note: "Writer filed this for the editor-in-chief.",
    },
  });

  const threads = [
    ["thr_oat", "Maya Chen", "maya", "Do you have a real oat milk or just the sweet one?", "OPEN"],
    ["thr_market", "Jonah", "fieldday", "We run a Saturday market in Sellwood. Want a pop-up in March?", "OPEN"],
    ["thr_ship", "Priya", "priya", "My subscription arrived crushed and the beans were all over the bag. Order 4412.", "OPEN"],
  ] as const;
  for (const [id, authorName, authorHandle, preview, status] of threads) {
    await prisma.inboxThread.upsert({
      where: { id },
      update: {},
      create: {
        id,
        brandId: "br_coffee",
        accountId: "acc_bsky",
        provider: "bluesky",
        authorName,
        authorHandle,
        preview,
        status,
        messages: {
          create: [{ id: `${id}_in`, direction: "INBOUND", body: preview, status: "RECEIVED" }],
        },
      },
    });
  }
  const replyBody = "That is on us. If the order number is not already in this thread, send it and we will ship a replacement today.";
  await prisma.inboxMessage.upsert({
    where: { id: "msg_ship_draft" },
    update: {},
    create: {
      id: "msg_ship_draft",
      threadId: "thr_ship",
      direction: "OUTBOUND",
      body: replyBody,
      status: "DRAFT",
      agentRunId: "run_inbox",
    },
  });
  await prisma.approval.upsert({
    where: { id: "apr_ship" },
    update: {},
    create: {
      id: "apr_ship",
      workspaceId: "ws_northwind",
      brandId: "br_coffee",
      kind: "REPLY",
      status: "PENDING",
      required: true,
      messageId: "msg_ship_draft",
      contentHash: sha256(replyBody),
      snapshot: { body: replyBody },
      note: "Inbox held a complaint for a person. It did not send.",
    },
  });

  for (let offset = -14; offset <= 0; offset += 1) {
    const capturedAt = day(offset, 12);
    const bump = offset === -6 ? 4 : 1;
    await prisma.metricSnapshot.upsert({
      where: { id: `met_bsky_${offset}` },
      update: {},
      create: {
        id: `met_bsky_${offset}`,
        accountId: "acc_bsky",
        capturedAt,
        impressions: 900 + (offset + 14) * 30,
        likes: 40 * bump,
        comments: 6 * bump,
        shares: 4 * bump,
        followers: 4200 + (offset + 14) * 8,
      },
    });
  }
  await prisma.metricSnapshot.upsert({
    where: { id: "met_guji_post" },
    update: {},
    create: {
      id: "met_guji_post",
      accountId: "acc_bsky",
      postTargetId: "post_guji_acc_bsky",
      capturedAt: day(-5, 12),
      impressions: 6400,
      likes: 410,
      comments: 48,
      shares: 36,
      saves: 22,
    },
  });
  await prisma.metricSnapshot.upsert({
    where: { id: "met_blend_post" },
    update: {},
    create: {
      id: "met_blend_post",
      accountId: "acc_bsky",
      postTargetId: "post_blend_acc_bsky",
      capturedAt: day(-2, 12),
      impressions: 1800,
      likes: 90,
      comments: 8,
      shares: 5,
    },
  });

  await prisma.notification.upsert({
    where: { id: "ntf_li" },
    update: {},
    create: {
      id: "ntf_li",
      workspaceId: "ws_northwind",
      userId: ava.id,
      kind: "connection.expiring",
      title: "LinkedIn token expires in 3 days",
      body: "Reconnect Northwind Coffee on LinkedIn before the queue misses a slot. This note went to every admin.",
      href: "/desk/accounts",
    },
  });
  await prisma.voiceExample.upsert({
    where: { id: "vox_1" },
    update: {},
    create: {
      id: "vox_1",
      brandId: "br_coffee",
      source: "human_edit",
      before: "You will not believe this barley espresso.",
      after: "Barley espresso, orange peel, a pinch of salt. Closer to a fireside than a latte.",
      weight: 2,
    },
  });
  await prisma.agentRun.upsert({
    where: { id: "run_writer" },
    update: {},
    create: {
      id: "run_writer",
      workspaceId: "ws_northwind",
      brandId: "br_coffee",
      agentKey: "creator",
      autonomy: "approve_to_publish",
      scopes: ["read", "draft"],
      status: "SUCCEEDED",
      model: "demo",
      input: { idea: "weekday opener" },
      output: { postId: "post_hiring" },
      triggeredBy: ava.id,
      actorType: "user",
    },
  });

  console.log("Seeded the Northwind newsroom. Demo sign-in is ava@northwind.studio when ALLOW_DEMO_LOGIN=true.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
