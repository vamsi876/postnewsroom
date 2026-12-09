import { product, type Scope } from "@postnewsroom/shared";
import {
  addReplyDraft,
  analyticsOverview,
  assertMediaBytes,
  createPost,
  findOpenSlot,
  getPost,
  listAccounts,
  listApprovals,
  listBrands,
  listInbox,
  listPosts,
  runAgent,
  saveMedia,
  schedulePost,
  submitPost,
  type Actor,
} from "@postnewsroom/server";
import { prisma } from "@postnewsroom/db";
import { z } from "zod";
import { parse, postCreateSchema } from "./schemas";

type Tool = {
  name: string;
  description: string;
  scope: Scope;
  inputSchema: Record<string, unknown>;
};

const tools: Tool[] = [
  { name: "list_brands", description: "List brands in the workspace.", scope: "read", inputSchema: { type: "object", properties: {} } },
  { name: "list_accounts", description: "List connected accounts, including connection health.", scope: "read", inputSchema: { type: "object", properties: { brandId: { type: "string" } } } },
  { name: "list_posts", description: "List drafts and scheduled posts.", scope: "read", inputSchema: { type: "object", properties: { brandId: { type: "string" } } } },
  { name: "find_open_slot", description: "Find the next open publishing slot for a brand.", scope: "read", inputSchema: { type: "object", properties: { brandId: { type: "string" } }, required: ["brandId"] } },
  { name: "create_draft", description: "Create a draft. Does not publish.", scope: "draft", inputSchema: { type: "object", properties: { brandId: { type: "string" }, body: { type: "string" }, title: { type: "string" }, accountIds: { type: "array", items: { type: "string" } } }, required: ["brandId", "body"] } },
  { name: "submit_for_approval", description: "Put the exact current draft in the approval queue.", scope: "draft", inputSchema: { type: "object", properties: { postId: { type: "string" } }, required: ["postId"] } },
  { name: "get_approval_status", description: "Read the approval queue.", scope: "read", inputSchema: { type: "object", properties: { status: { type: "string" } } } },
  { name: "schedule_post", description: "Schedule a post that is not waiting on a required approval.", scope: "schedule", inputSchema: { type: "object", properties: { postId: { type: "string" }, scheduledAt: { type: "string" } }, required: ["postId", "scheduledAt"] } },
  { name: "get_post_status", description: "Return per-network status and the public permalink only when the post is verified live.", scope: "read", inputSchema: { type: "object", properties: { postId: { type: "string" } }, required: ["postId"] } },
  { name: "upload_media", description: "Upload a file directly. Pass base64 bytes. No third-party drive required.", scope: "draft", inputSchema: { type: "object", properties: { filename: { type: "string" }, mime: { type: "string" }, data_base64: { type: "string" }, alt: { type: "string" } }, required: ["filename", "mime", "data_base64"] } },
  { name: "list_inbox", description: "List inbox threads.", scope: "read", inputSchema: { type: "object", properties: { brandId: { type: "string" } } } },
  { name: "draft_reply", description: "Save a reply draft into the approval queue.", scope: "reply", inputSchema: { type: "object", properties: { threadId: { type: "string" }, body: { type: "string" } }, required: ["threadId", "body"] } },
  { name: "get_analytics", description: "Summarize the last 30 days, including follower change.", scope: "read", inputSchema: { type: "object", properties: { brandId: { type: "string" } }, required: ["brandId"] } },
  { name: "get_audit_log", description: "Read the audit log.", scope: "read", inputSchema: { type: "object", properties: { limit: { type: "number" } } } },
  { name: "run_agent", description: "Run a built-in or custom agent.", scope: "read", inputSchema: { type: "object", properties: { agent: { type: "string" }, brandId: { type: "string" }, payload: { type: "object" } }, required: ["agent", "brandId"] } },
];

function result(data: unknown) {
  return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
}

export async function handleMcp(request: Request, actor: Actor, workspaceId: string): Promise<Response> {
  const message = (await request.json()) as { id?: string | number; method?: string; params?: Record<string, unknown> };
  const id = message.id ?? null;
  if (message.method === "notifications/initialized") return new Response(null, { status: 202 });
  if (message.method === "initialize") {
    return rpc(id, {
      protocolVersion: "2025-03-26",
      capabilities: { tools: {} },
      serverInfo: { name: product.slug, version: product.version },
    });
  }
  if (message.method === "tools/list") {
    const visible = tools.filter((tool) => actor.scopes.includes(tool.scope) || (tool.name === "run_agent" && actor.scopes.includes("read")));
    return rpc(id, { tools: visible.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })) });
  }
  if (message.method === "tools/call") {
    const params = (message.params ?? {}) as { name?: string; arguments?: Record<string, unknown> };
    const tool = tools.find((item) => item.name === params.name);
    if (!tool) return rpcError(id, -32602, "Unknown tool.");
    if (!actor.scopes.includes(tool.scope)) return rpcError(id, -32001, `This key does not have the ${tool.scope} scope.`);
    try {
      const data = await callTool(tool.name, params.arguments ?? {}, actor, workspaceId);
      return rpc(id, result(data));
    } catch (error) {
      const messageText = error instanceof Error ? error.message : "Tool failed.";
      return rpc(id, { content: [{ type: "text", text: messageText }], isError: true });
    }
  }
  if (message.method === "ping") return rpc(id, {});
  return rpcError(id, -32601, "Method not found.");
}

async function callTool(name: string, args: Record<string, unknown>, actor: Actor, workspaceId: string) {
  switch (name) {
    case "list_brands":
      return listBrands(workspaceId);
    case "list_accounts":
      return listAccounts(workspaceId, stringArg(args.brandId));
    case "list_posts":
      return listPosts(workspaceId, { brandId: stringArg(args.brandId) });
    case "find_open_slot":
      return { slot: await findOpenSlot(workspaceId, String(args.brandId)) };
    case "create_draft": {
      const draft = parse(postCreateSchema, args);
      return createPost({ workspaceId, actor, ...draft });
    }
    case "submit_for_approval":
      return submitPost(workspaceId, String(args.postId), actor);
    case "get_approval_status":
      return listApprovals(workspaceId, stringArg(args.status), actor);
    case "schedule_post":
      return schedulePost(workspaceId, String(args.postId), actor, String(args.scheduledAt));
    case "get_post_status": {
      const post = await getPost(workspaceId, String(args.postId));
      return {
        id: post.id,
        status: post.status,
        hash: post.contentHash,
        targets: post.targets.map((target) => ({
          provider: target.provider,
          status: target.status,
          permalink: target.status === "PUBLISHED" ? target.permalink : "",
          reason: target.lastError,
          fix: target.suggestedFix,
        })),
      };
    }
    case "upload_media": {
      const file = parse(
        z.object({
          filename: z.string().trim().min(1).max(120),
          mime: z.enum(["image/jpeg", "image/png", "image/webp", "image/gif", "video/mp4", "text/plain"]),
          data_base64: z.string().min(1).max(12_000_000),
          alt: z.string().max(300).optional(),
        }),
        args,
      );
      const bytes = Buffer.from(file.data_base64, "base64");
      assertMediaBytes(file.mime, bytes);
      return saveMedia({ workspaceId, filename: file.filename, mime: file.mime, bytes, alt: file.alt ?? "", actor });
    }
    case "list_inbox":
      return listInbox(workspaceId, stringArg(args.brandId));
    case "draft_reply":
      return addReplyDraft({ workspaceId, actor, threadId: String(args.threadId), body: String(args.body), queue: true });
    case "get_analytics": {
      const to = new Date();
      const from = new Date(to.getTime() - 30 * 86400000);
      return analyticsOverview(workspaceId, String(args.brandId), from, to);
    }
    case "get_audit_log":
      return prisma.auditLog.findMany({
        where: { workspaceId },
        orderBy: { createdAt: "desc" },
        take: Math.min(100, Number(args.limit ?? 50) || 50),
      });
    case "run_agent":
      return runAgent({
        workspaceId,
        actor,
        agentKey: String(args.agent),
        brandId: String(args.brandId),
        payload: args.payload && typeof args.payload === "object" ? (args.payload as Record<string, unknown>) : {},
      });
    default:
      throw new Error("Unknown tool.");
  }
}

function stringArg(value: unknown): string | undefined {
  return typeof value === "string" && value ? value : undefined;
}

function rpc(id: string | number | null, resultBody: unknown): Response {
  return Response.json({ jsonrpc: "2.0", id, result: resultBody });
}

function rpcError(id: string | number | null, code: number, message: string): Response {
  return Response.json({ jsonrpc: "2.0", id, error: { code, message } });
}

export const mcpToolNames = tools.map((tool) => tool.name);
