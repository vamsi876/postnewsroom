import { Queue, Worker } from "bullmq";
import IORedis from "ioredis";
import { product } from "@postnewsroom/shared";
import { deliverPendingWebhooks, publishDue, runDueAgents, assertRuntimeSecrets } from "@postnewsroom/server";

assertRuntimeSecrets();

const redisUrl = process.env.REDIS_URL ?? "redis://127.0.0.1:6379";
const connection = new IORedis(redisUrl, { maxRetriesPerRequest: null });
const queue = new Queue(product.slug, { connection });

async function tick(): Promise<void> {
  const published = await publishDue();
  const webhooks = await deliverPendingWebhooks();
  const agents = await runDueAgents();
  if (published || webhooks || agents) {
    console.log(JSON.stringify({ published, webhooks, agents }));
  }
}

const worker = new Worker(
  product.slug,
  async (job) => {
    if (job.name === "tick") await tick();
  },
  { connection },
);

worker.on("failed", (job, error) => {
  console.error("job failed", job?.id, error.message);
});

await queue.add(
  "tick",
  {},
  { repeat: { every: 10_000 }, jobId: "tick", removeOnComplete: 20 },
);

console.log(`${product.name} worker started`);
