import { prisma } from "@postnewsroom/db";
import type { Prisma } from "@postnewsroom/db";
import { fitToLimit, type ProviderId, type VoiceProfile } from "@postnewsroom/shared";
import { decryptString } from "./crypto";
import { DomainError } from "./errors";
import { EgressError, assertEgressUrl, policyFor, safeFetch } from "./egress";
import { id } from "./ids";
import { unwrapFence } from "./prompt-safety";

export type Llm = {
  id: string;
  model: string;
  cents: number;
  complete(system: string, user: string): Promise<string>;
};

export function parseModelJson(text: string): Record<string, unknown> {
  const trimmed = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  const slice = start >= 0 && end > start ? trimmed.slice(start, end + 1) : trimmed;
  const parsed: unknown = JSON.parse(slice);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Model did not return a JSON object.");
  }
  return parsed as Record<string, unknown>;
}

export function demoCreator(input: {
  idea: string;
  providers: string[];
  voice: VoiceProfile;
}): { notes: string; variants: { provider: string; text: string }[] } {
  let idea = input.idea.replace(/\s+/g, " ").trim();
  for (const word of input.voice.avoid) {
    if (!word.trim()) continue;
    idea = idea.replace(new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "ig"), "").replace(/\s+/g, " ").trim();
  }
  const sensory = /farm|specific|sensory|dry/i.test(`${input.voice.tone} ${input.voice.principles.join(" ")}`);
  const base = sensory
    ? `${idea.replace(/\.$/, "")}. Named, specific, and done.`
    : idea.endsWith(".")
      ? idea
      : `${idea}.`;
  return {
    notes: "Drafted from the saved voice and the posts already on this brand. Nothing is scheduled.",
    variants: input.providers.map((provider) => {
      const tuned =
        provider === "linkedin"
          ? `${base}\n\nWe would rather be precise than loud.`
          : provider === "x"
            ? base
            : base;
      return { provider, text: fitToLimit(tuned, provider as ProviderId) };
    }),
  };
}

export function demoPlan(input: { goal: string; days: number; pillars: string[] }): { title: string; body: string }[] {
  const pillars = input.pillars.length ? input.pillars : ["a useful note"];
  const goal = input.goal.replace(/\s+/g, " ").trim();
  return Array.from({ length: input.days }, (_, index) => {
    const pillar = pillars[index % pillars.length] ?? "a useful note";
    return {
      title: pillar,
      body: `${pillar.charAt(0).toUpperCase()}${pillar.slice(1)}. ${goal.replace(/\.$/, "")}. This is a draft for the queue.`,
    };
  });
}

export function demoReply(text: string): string {
  const lower = text.toLowerCase();
  if (/crush|broke|spill|refund|shipping|damaged/.test(lower)) {
    return "That is on us. If the order number is not already in this thread, send it and we will ship a replacement today. Sorry you had to unpack a mess.";
  }
  if (/oat/.test(lower)) {
    return "We use the plain oat milk, not the sweetened one. We can also steam dairy or leave the milk out. Tell us which you want and we will mark the cup.";
  }
  if (/market|pop-up|collab|collaboration/.test(lower)) {
    return "Thank you for the invite. A two-hour tasting is more honest than a full pop-up right now. Send the date and the address and we will answer this week.";
  }
  if (/pause|subscription/.test(lower)) {
    return "You can pause one month without losing the price. Reply “pause” plus the month and we will skip that ship date.";
  }
  return "Thank you for writing. We read it. If you want a follow-up, tell us which cup or order you mean.";
}

export function demoInsights(stats: {
  topTitle: string;
  topEngagement: number;
  median: number;
  followerDelta: number;
}): { narrative: string; actions: string[] } {
  const multiple = stats.median > 0 ? Math.round((stats.topEngagement / stats.median) * 10) / 10 : 1;
  return {
    narrative: `“${stats.topTitle}” did ${multiple}× the median engagement. Follower change in this window is ${stats.followerDelta >= 0 ? "+" : ""}${stats.followerDelta}.`,
    actions: [
      `Write the next post as a follow-up to “${stats.topTitle}”.`,
      "Keep new drafts inside the saved voice. They wait in the queue until a person approves the exact text.",
      "Check connection health before the first scheduled post of the week.",
    ],
  };
}

class DemoLlm implements Llm {
  id = "demo";
  model = "demo";
  cents = 0;
  async complete(system: string, user: string): Promise<string> {
    const agent = /AGENT:([a-z_]+)/.exec(system)?.[1] ?? "custom";
    const input = safeJson(user);
    if (agent === "creator" || agent === "repurposer") {
      return JSON.stringify(
        demoCreator({
          idea: unwrapFence(String(input.idea ?? input.text ?? ""), "idea"),
          providers: array(input.providers),
          voice: voiceFrom(input.voice),
        }),
      );
    }
    if (agent === "planner" || agent === "coordinator") {
      return JSON.stringify({
        summary: `Plan for: ${String(input.goal ?? "the week")}`,
        items: demoPlan({
          goal: unwrapFence(String(input.goal ?? "Show up with something specific."), "goal"),
          days: Number(input.days ?? 5) || 5,
          pillars: pillarList(input.pillars),
        }),
      });
    }
    if (agent === "inbox") {
      if (input.threadId || input.comment || input.text) {
        const comment = unwrapFence(String(input.comment ?? input.text ?? ""), "comment");
        return JSON.stringify({ threadId: String(input.threadId ?? ""), body: demoReply(comment) });
      }
      const threads = Array.isArray(input.threads) ? input.threads : [];
      return JSON.stringify({
        replies: threads.map((thread) => {
          const row = thread as Record<string, unknown>;
          return { threadId: String(row.id ?? ""), body: demoReply(String(row.text ?? "")) };
        }),
      });
    }
    if (agent === "insights") {
      return JSON.stringify(
        demoInsights({
          topTitle: String(input.topTitle ?? "the best recent post"),
          topEngagement: Number(input.topEngagement ?? 0),
          median: Number(input.median ?? 0),
          followerDelta: Number(input.followerDelta ?? 0),
        }),
      );
    }
    if (agent === "trend_scout") {
      return JSON.stringify({
        note: "No external trend feed is connected. These ideas come from this brand’s own pillars.",
        items: demoPlan({
          goal: "A timely angle, still in our voice, not a trend-jack from a live feed.",
          days: 2,
          pillars: pillarList(input.pillars),
        }),
      });
    }
    return JSON.stringify({
      summary: unwrapFence(String(input.prompt ?? "Custom agent finished without a side effect."), "prompt"),
      actions: [
        {
          tool: "create_draft",
          input: {
            title: "Custom agent draft",
            body: `Note from a custom agent: ${unwrapFence(String(input.prompt ?? ""), "prompt").slice(0, 400)}`,
          },
        },
      ],
    });
  }
}

function safeJson(text: string): Record<string, unknown> {
  try {
    return parseModelJson(text);
  } catch {
    return { prompt: text };
  }
}

function pillarList(value: unknown): string[] {
  if (Array.isArray(value)) return array(value);
  const text = unwrapFence(String(value ?? ""), "pillars");
  return text.split("\n").map((item) => item.trim()).filter(Boolean);
}

function array(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function voiceFrom(value: unknown): VoiceProfile {
  const raw = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  return {
    tone: typeof raw.tone === "string" ? raw.tone : "",
    principles: array(raw.principles),
    avoid: array(raw.avoid),
    exemplars: array(raw.exemplars),
    avgLength: typeof raw.avgLength === "number" ? raw.avgLength : 0,
    learnedSummary: typeof raw.learnedSummary === "string" ? raw.learnedSummary : "",
  };
}

class OpenAiCompatibleLlm implements Llm {
  constructor(
    readonly id: string,
    readonly model: string,
    private readonly baseUrl: string,
    private readonly apiKey: string,
    readonly cents: number,
  ) {}

  async complete(system: string, user: string): Promise<string> {
    const response = await safeFetch(
      fetch,
      `${this.baseUrl.replace(/\/$/, "")}/chat/completions`,
      {
        method: "POST",
        headers: {
          authorization: `Bearer ${this.apiKey}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          model: this.model,
          temperature: 0.4,
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
          response_format: { type: "json_object" },
        }),
        signal: AbortSignal.timeout(45_000),
      },
      "model",
    );
    if (!response.ok) {
      throw new DomainError("LLM", `The model returned ${response.status}. Try again, or switch back to the built-in model.`, 502);
    }
    const json = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    return json.choices?.[0]?.message?.content ?? "";
  }
}

class AnthropicLlm implements Llm {
  constructor(
    readonly model: string,
    private readonly apiKey: string,
    readonly cents: number,
  ) {}

  id = "anthropic";

  async complete(system: string, user: string): Promise<string> {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: this.model,
        max_tokens: 2000,
        system,
        messages: [{ role: "user", content: user }],
      }),
      signal: AbortSignal.timeout(45_000),
    });
    if (!response.ok) {
      throw new DomainError("LLM", `Anthropic returned ${response.status}. Check the key and try again.`, 502);
    }
    const json = (await response.json()) as { content?: { text?: string }[] };
    return json.content?.map((part) => part.text ?? "").join("\n") ?? "";
  }
}

export async function resolveLlm(workspaceId: string): Promise<Llm> {
  const config = await prisma.llmConfig.findUnique({ where: { workspaceId } });
  if (!config || config.provider === "demo") return new DemoLlm();
  const apiKey = config.apiKeyEnc ? decryptString(config.apiKeyEnc) : "";
  const cents = 2;
  if (config.provider === "anthropic") {
    if (!apiKey) throw new DomainError("LLM", "Add an Anthropic API key in settings.", 400);
    return new AnthropicLlm(config.model || "claude-3-5-haiku-latest", apiKey, cents);
  }
  if (config.provider === "ollama") {
    const base = await modelBase(config.baseUrl || "http://127.0.0.1:11434/v1");
    return new OpenAiCompatibleLlm("ollama", config.model || "llama3.1", base, apiKey || "ollama", 0);
  }
  if (config.provider === "xai") {
    if (!apiKey) throw new DomainError("LLM", "Add an xAI API key in settings.", 400);
    const base = await modelBase("https://api.x.ai/v1");
    return new OpenAiCompatibleLlm("xai", config.model || "grok-3", base, apiKey, cents);
  }
  if (!apiKey) throw new DomainError("LLM", "Add an API key for the OpenAI-compatible model.", 400);
  const base = await modelBase(config.baseUrl || "https://api.openai.com/v1");
  return new OpenAiCompatibleLlm(config.provider || "openai", config.model || "gpt-4o-mini", base, apiKey, cents);
}

async function modelBase(url: string): Promise<string> {
  try {
    await assertEgressUrl(url, policyFor("model"));
  } catch (error) {
    const message = error instanceof EgressError ? error.message : "That model URL is not allowed.";
    throw new DomainError("LLM", message, 400);
  }
  return url;
}

export async function chargeModel(workspaceId: string, cents: number, note: string): Promise<void> {
  if (cents <= 0) return;
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('postnewsroom.model'), hashtext(${workspaceId}))`;
    const guardrail = await tx.guardrail.findUnique({ where: { workspaceId } });
    const budget = guardrail?.dailyBudgetCents ?? 500;
    const start = new Date();
    start.setUTCHours(0, 0, 0, 0);
    const spent = await tx.usageLedger.aggregate({
      where: { workspaceId, createdAt: { gte: start } },
      _sum: { cents: true },
    });
    const used = spent._sum.cents ?? 0;
    if (used + cents > budget) {
      throw new DomainError(
        "BUDGET",
        `Today’s model budget is ${budget}¢ and ${used}¢ is already used. This run was not sent to the model.`,
        402,
      );
    }
    await tx.usageLedger.create({
      data: { id: id("use"), workspaceId, kind: "llm", cents, note },
    });
  });
}

export function voiceJson(profile: VoiceProfile): Prisma.InputJsonValue {
  return {
    tone: profile.tone,
    principles: profile.principles,
    avoid: profile.avoid,
    exemplars: profile.exemplars,
    avgLength: profile.avgLength,
    learnedSummary: profile.learnedSummary,
  };
}
