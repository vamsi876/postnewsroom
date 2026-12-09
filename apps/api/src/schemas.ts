import { z } from "zod";
import { providerIds, roles, scopes } from "@postnewsroom/shared";
import { DomainError } from "@postnewsroom/server";

const id = z.string().trim().min(1).max(80);
const text = (max: number) => z.string().trim().max(max);

export const voiceSchema = z.object({
  tone: text(200).default(""),
  principles: z.array(text(160)).max(20).default([]),
  avoid: z.array(text(80)).max(40).default([]),
  exemplars: z.array(text(2000)).max(12).default([]),
  avgLength: z.number().int().nonnegative().max(20_000).default(0),
  learnedSummary: text(1000).default(""),
});

export const registerSchema = z.object({
  email: z.string().trim().email().max(200),
  name: text(80).min(1),
  password: z.string().min(8).max(200),
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(200),
  password: z.string().min(1).max(200),
});

export const brandCreateSchema = z.object({
  name: text(80).min(1),
  description: text(500).optional(),
  timezone: text(80).optional(),
  pillars: z.array(text(80)).max(12).optional(),
  goals: text(2000).optional(),
  voice: voiceSchema.optional(),
});

export const brandPatchSchema = brandCreateSchema.partial();

export const accountSchema = z.object({
  brandId: id,
  provider: z.enum(providerIds),
  demo: z.boolean().optional(),
  handle: text(80).optional(),
  displayName: text(80).optional(),
  credentials: z.record(z.string(), z.string().max(4000)).optional(),
  tokenExpiresAt: z.string().datetime().nullable().optional(),
});

export const postCreateSchema = z.object({
  brandId: id,
  title: text(140).optional(),
  body: text(20_000).min(1),
  accountIds: z.array(id).max(20).optional(),
  variants: z.array(z.object({ provider: z.enum(providerIds), body: text(20_000) })).max(12).optional(),
  mediaIds: z.array(id).max(10).optional(),
  scheduledAt: z.string().datetime().nullable().optional(),
  clientKey: text(120).nullable().optional(),
});

export const postPatchSchema = z.object({
  title: text(140).optional(),
  body: text(20_000).min(1).optional(),
  accountIds: z.array(id).max(20).optional(),
  variants: z.array(z.object({ provider: z.enum(providerIds), body: text(20_000) })).max(12).optional(),
  mediaIds: z.array(id).max(10).optional(),
  scheduledAt: z.string().datetime().nullable().optional(),
});

export const scheduleSchema = z.object({ scheduledAt: z.string().datetime() });
export const linkSchema = z.object({ label: text(80).optional(), email: z.string().email().optional() });
export const decisionSchema = z.object({
  decision: z.enum(["approve", "reject"]),
  scheduledAt: z.string().datetime().nullable().optional(),
});
export const replySchema = z.object({
  body: text(5000).min(1),
  queue: z.boolean().optional(),
});
export const customAgentSchema = z.object({
  name: text(80).min(1),
  systemPrompt: text(8000).default(""),
  tools: z.array(text(40)).max(20).default([]),
  scopes: z.array(z.enum(scopes)).max(6).default([]),
  autonomy: z.enum(["suggest", "approve_to_publish", "autonomous"]).default("approve_to_publish"),
  triggerType: z.enum(["manual", "cron"]).optional(),
  cron: text(80).optional(),
  brandId: id.optional(),
});
export const runAgentSchema = z.object({
  brandId: id.optional(),
  payload: z.record(z.string(), z.unknown()).optional(),
  autonomy: z.enum(["suggest", "approve_to_publish", "autonomous"]).optional(),
  idea: text(2000).optional(),
  goal: text(2000).optional(),
});
export const guardrailSchema = z.object({
  bannedTopics: z.array(text(80)).max(50).optional(),
  maxPostsPerDay: z.number().int().positive().max(500).optional(),
  maxRepliesPerHour: z.number().int().positive().max(500).optional(),
  dailyBudgetCents: z.number().int().nonnegative().max(1_000_000).optional(),
  quietHoursStart: z.number().int().min(0).max(23).optional(),
  quietHoursEnd: z.number().int().min(0).max(23).optional(),
});
export const llmSchema = z.object({
  provider: z.enum(["demo", "openai", "anthropic", "xai", "ollama"]),
  model: text(120).optional(),
  baseUrl: z.string().url().max(300).optional().or(z.literal("")),
  apiKey: z.string().max(500).optional(),
});
export const apiKeySchema = z.object({
  name: text(80).min(1),
  scopes: z.array(z.enum(scopes)).min(1).max(6),
});
export const webhookSchema = z.object({
  url: z.string().url().max(500),
  events: z.array(text(60)).min(1).max(20),
});
export const tokenSchema = z.string().trim().min(16).max(200);

export const memberSchema = z.object({
  email: z.string().trim().email().max(200),
  role: z.enum(roles),
});
export const listQuerySchema = z.object({
  brandId: id.optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  status: text(40).optional(),
});

export function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    const message = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "body"}: ${issue.message}`)
      .join("; ");
    throw new DomainError("VALIDATION", message, 400);
  }
  return parsed.data;
}
