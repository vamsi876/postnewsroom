import { product, scopes, webhookEvents } from "@postnewsroom/shared";
import { z } from "zod";
import {
  accountSchema,
  apiKeySchema,
  brandCreateSchema,
  brandPatchSchema,
  customAgentSchema,
  decisionSchema,
  guardrailSchema,
  linkSchema,
  llmSchema,
  loginSchema,
  memberSchema,
  postCreateSchema,
  postPatchSchema,
  registerSchema,
  replySchema,
  runAgentSchema,
  scheduleSchema,
  webhookSchema,
} from "./schemas";

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type OpenApiDocument = {
  openapi: "3.1.0";
  info: { title: string; version: string; description: string };
  servers: { url: string; description: string }[];
  tags: { name: string; description: string }[];
  paths: Record<string, Record<string, Json>>;
  components: {
    schemas: Record<string, Json>;
    securitySchemes: Record<string, Json>;
  };
};

type Auth = "public" | "either" | "api-key" | "manager";

type Op = {
  method: "get" | "post" | "patch" | "put" | "delete";
  path: string;
  operationId: string;
  tag: string;
  summary: string;
  description: string;
  auth: Auth;
  scope?: string;
  query?: ("brandId" | "from" | "to" | "status")[];
  queryRequired?: ("brandId" | "from" | "to" | "status")[];
  body?: keyof typeof bodySchemas;
  successStatus?: number;
  successDescription: string;
  successSchema: string;
  successContentType?: string;
  errors: number[];
  example?: Json;
  cli?: string;
  limit?: string;
};

const bodySchemas = {
  Register: registerSchema,
  Login: loginSchema,
  BrandCreate: brandCreateSchema,
  BrandPatch: brandPatchSchema,
  AccountConnect: accountSchema,
  PostCreate: postCreateSchema,
  PostPatch: postPatchSchema,
  Schedule: scheduleSchema,
  ApprovalLink: linkSchema,
  Decision: decisionSchema,
  Reply: replySchema,
  CustomAgent: customAgentSchema,
  RunAgent: runAgentSchema,
  Guardrail: guardrailSchema,
  Llm: llmSchema,
  ApiKeyCreate: apiKeySchema,
  WebhookCreate: webhookSchema,
  Member: memberSchema,
};

const errorText: Record<number, string> = {
  400: "The body or query failed validation, or the workspace was missing.",
  401: "The session or API key is missing or not valid.",
  403: "The caller lacks the scope, the role, or a matching CSRF token.",
  404: "The row is not in this workspace, or the public link expired.",
  409: "The draft changed, a unique key collided, or the action is no longer allowed.",
  413: "The body is over 1 MB, or over 12 MB on /mcp and /v1/media.",
  429: "The Redis rate limit for this caller was exceeded.",
  500: "Unexpected failure. The message is generic. The server logs the error name only.",
  502: "The model provider returned an error.",
  503: "Redis is unreachable, so the rate limiter refused the call.",
};

const queryParams: Record<string, { description: string; schema: Json }> = {
  brandId: { description: "Limit the list to one brand.", schema: { type: "string" } },
  from: { description: "ISO-8601 start. On posts this filters scheduledAt.", schema: { type: "string", format: "date-time" } },
  to: { description: "ISO-8601 end. On posts this filters scheduledAt.", schema: { type: "string", format: "date-time" } },
  status: { description: "Exact status string, for example PENDING or SCHEDULED.", schema: { type: "string" } },
};

const ops: Op[] = [
  {
    method: "get",
    path: "/health",
    operationId: "health",
    tag: "Service",
    summary: "Health",
    description: "Process is up. Does not check Postgres or Redis.",
    auth: "public",
    successDescription: "Name, version, and whether the public development encryption key is in use.",
    successSchema: "Health",
    errors: [],
  },
  {
    method: "get",
    path: "/openapi.json",
    operationId: "openapiDocument",
    tag: "Service",
    summary: "This document",
    description: "The OpenAPI document generated from the route table and the Zod schemas.",
    auth: "public",
    successDescription: "OpenAPI 3.1 document.",
    successSchema: "Empty",
    errors: [],
  },
  {
    method: "get",
    path: "/docs",
    operationId: "apiIndex",
    tag: "Service",
    summary: "Short HTML index",
    description: "A path list for a running API. The developer site is the guide.",
    auth: "public",
    successDescription: "HTML.",
    successSchema: "Empty",
    successContentType: "text/html",
    errors: [],
  },
  {
    method: "get",
    path: "/v1/meta",
    operationId: "meta",
    tag: "Service",
    summary: "Product metadata",
    description: "Name, version, pitch, and the provider list.",
    auth: "public",
    successDescription: "Product object.",
    successSchema: "Meta",
    errors: [],
  },
  {
    method: "post",
    path: "/mcp",
    operationId: "mcp",
    tag: "MCP",
    summary: "MCP endpoint",
    description: "Stateless MCP, protocol 2025-03-26, server name postnewsroom. Requires an API key. A session cookie is rejected.",
    auth: "api-key",
    successDescription: "JSON-RPC result.",
    successSchema: "JsonObject",
    errors: [401, 413],
    example: { jsonrpc: "2.0", id: 1, method: "tools/list" },
  },
  {
    method: "post",
    path: "/v1/auth/register",
    operationId: "register",
    tag: "Auth",
    summary: "Register the first owner",
    description: "Open while the database has no users, unless ALLOW_REGISTRATION is true (always open) or false (always closed). Creates a user, a workspace, and an owner membership.",
    auth: "public",
    body: "Register",
    successDescription: "The new user and workspace. Sets nr_session and nr_csrf.",
    successSchema: "SessionUser",
    errors: [400, 403, 409, 429, 503],
  },
  {
    method: "post",
    path: "/v1/auth/login",
    operationId: "login",
    tag: "Auth",
    summary: "Sign in",
    description: "Email and password. Missing users still pay a bcrypt compare.",
    auth: "public",
    body: "Login",
    successDescription: "The user. Sets nr_session and nr_csrf.",
    successSchema: "SessionUser",
    errors: [401, 429, 503],
  },
  {
    method: "post",
    path: "/v1/auth/demo",
    operationId: "demoLogin",
    tag: "Auth",
    summary: "Open the demo desk",
    description: "Requires ALLOW_DEMO_LOGIN=true. Signs in the seeded owner.",
    auth: "public",
    successDescription: "The seeded user.",
    successSchema: "SessionUser",
    errors: [403, 404, 429, 503],
  },
  {
    method: "post",
    path: "/v1/auth/logout",
    operationId: "logout",
    tag: "Auth",
    summary: "Sign out",
    description: "Clears the session cookie.",
    auth: "either",
    successDescription: "ok true.",
    successSchema: "Ok",
    errors: [],
  },
  {
    method: "get",
    path: "/v1/auth/me",
    operationId: "me",
    tag: "Auth",
    summary: "Current user",
    description: "The session user and memberships. An API key can call this too.",
    auth: "either",
    successDescription: "User and memberships.",
    successSchema: "Me",
    errors: [401],
  },
  {
    method: "get",
    path: "/v1/brands",
    operationId: "listBrands",
    tag: "Brands",
    summary: "List brands",
    description: "Brands in the caller's workspace.",
    auth: "either",
    scope: "read",
    cli: "brands",
    successDescription: "Brand rows.",
    successSchema: "BrandList",
    errors: [401, 403],
  },
  {
    method: "post",
    path: "/v1/brands",
    operationId: "createBrand",
    tag: "Brands",
    summary: "Create a brand",
    description: "Name is required. bestHours defaults to 9 and 15.",
    auth: "either",
    scope: "draft",
    body: "BrandCreate",
    successDescription: "The brand.",
    successSchema: "Brand",
    errors: [400, 401, 403],
  },
  {
    method: "patch",
    path: "/v1/brands/{id}",
    operationId: "updateBrand",
    tag: "Brands",
    summary: "Update a brand",
    description: "Sends only the fields to change.",
    auth: "either",
    scope: "draft",
    body: "BrandPatch",
    successDescription: "The brand.",
    successSchema: "Brand",
    errors: [400, 401, 403, 404],
  },
  {
    method: "get",
    path: "/v1/accounts",
    operationId: "listAccounts",
    tag: "Accounts",
    summary: "List accounts",
    description: "Never returns credentialsEnc. Health is HEALTHY, EXPIRING, EXPIRED, DISCONNECTED, or UNKNOWN.",
    auth: "either",
    scope: "read",
    query: ["brandId"],
    cli: "accounts",
    successDescription: "Account rows.",
    successSchema: "AccountList",
    errors: [401, 403],
  },
  {
    method: "post",
    path: "/v1/accounts",
    operationId: "connectAccount",
    tag: "Accounts",
    summary: "Connect an account",
    description: "Checks draft, then requires an owner or admin session. An API key cannot connect an account. demo true creates a practice account when ALLOW_DEMO_ACCOUNTS is not false. Live credentials are verified with the official adapter.",
    auth: "manager",
    scope: "draft",
    body: "AccountConnect",
    successStatus: 201,
    successDescription: "The account, without credentials.",
    successSchema: "Account",
    errors: [400, 401, 403],
  },
  {
    method: "post",
    path: "/v1/accounts/health",
    operationId: "checkConnections",
    tag: "Accounts",
    summary: "Recheck connections",
    description: "Demo accounts are not called. A token inside seven days is EXPIRING. A past token is EXPIRED. Admins are notified when health changes away from HEALTHY.",
    auth: "either",
    scope: "read",
    successDescription: "Per-account health.",
    successSchema: "HealthReport",
    errors: [401, 403],
  },
  {
    method: "get",
    path: "/v1/posts",
    operationId: "listPosts",
    tag: "Posts",
    summary: "List posts",
    description: "At most 200 rows. No cursor. from and to filter scheduledAt.",
    auth: "either",
    scope: "read",
    query: ["brandId", "from", "to", "status"],
    cli: "posts",
    limit: "200",
    successDescription: "Post rows.",
    successSchema: "PostList",
    errors: [401, 403],
  },
  {
    method: "post",
    path: "/v1/posts",
    operationId: "createPost",
    tag: "Posts",
    summary: "Create a draft",
    description: "clientKey is unique per brand. The same key returns the existing post. The hash covers body, variants, media ids, and account ids. It does not cover the clock.",
    auth: "either",
    scope: "draft",
    body: "PostCreate",
    successStatus: 201,
    cli: 'posts:create --brand <id> --body "text"',
    successDescription: "The post. A repeated clientKey returns the original.",
    successSchema: "Post",
    errors: [400, 401, 403],
  },
  {
    method: "get",
    path: "/v1/posts/{id}",
    operationId: "getPost",
    tag: "Posts",
    summary: "Get a post",
    description: "One post in this workspace, including targets.",
    auth: "either",
    scope: "read",
    cli: "status <postId>",
    successDescription: "The post.",
    successSchema: "Post",
    errors: [401, 403, 404],
  },
  {
    method: "patch",
    path: "/v1/posts/{id}",
    operationId: "updatePost",
    tag: "Posts",
    summary: "Edit a draft",
    description: "Editing the text invalidates pending and approved rows and returns the post to draft.",
    auth: "either",
    scope: "draft",
    body: "PostPatch",
    successDescription: "The post.",
    successSchema: "Post",
    errors: [400, 401, 403, 404, 409],
  },
  {
    method: "post",
    path: "/v1/posts/{id}/submit",
    operationId: "submitPost",
    tag: "Posts",
    summary: "Submit for approval",
    description: "Stores a PENDING approval of the current hash and moves a DRAFT to PENDING_APPROVAL.",
    auth: "either",
    scope: "draft",
    successDescription: "The approval.",
    successSchema: "Approval",
    errors: [401, 403, 404, 409],
  },
  {
    method: "post",
    path: "/v1/posts/{id}/schedule",
    operationId: "schedulePost",
    tag: "Posts",
    summary: "Schedule an approved post",
    description: "Requires an approval of the current hash. Changing the time does not change that hash.",
    auth: "either",
    scope: "schedule",
    body: "Schedule",
    successDescription: "The post.",
    successSchema: "Post",
    errors: [400, 401, 403, 404, 409],
  },
  {
    method: "post",
    path: "/v1/posts/{id}/retry",
    operationId: "retryPost",
    tag: "Posts",
    summary: "Retry targets that need attention",
    description: "Requeues targets in NEEDS_ATTENTION or QUEUED. A retry does not create a second copy on a network that cannot be looked up.",
    auth: "either",
    scope: "publish",
    successDescription: "Per-target results.",
    successSchema: "RetryResults",
    errors: [401, 403, 404],
  },
  {
    method: "post",
    path: "/v1/posts/{id}/link",
    operationId: "createApprovalLink",
    tag: "Approvals",
    summary: "Create an approval link",
    description: "Token is shown once. Path is /review/{token} and expires in 14 days. email, when set, must be an existing CLIENT member. That share is bound to the current hash and expires with the link.",
    auth: "either",
    scope: "draft",
    body: "ApprovalLink",
    successDescription: "token, expiresAt, and path.",
    successSchema: "ApprovalLinkCreated",
    errors: [400, 401, 403, 404],
  },
  {
    method: "get",
    path: "/v1/approvals",
    operationId: "listApprovals",
    tag: "Approvals",
    summary: "List approvals",
    description: "At most 100 rows. A CLIENT user sees only posts shared with them.",
    auth: "either",
    scope: "read",
    query: ["status"],
    cli: "approvals",
    limit: "100",
    successDescription: "Approval rows.",
    successSchema: "ApprovalList",
    errors: [401, 403],
  },
  {
    method: "post",
    path: "/v1/approvals/{id}",
    operationId: "decideApproval",
    tag: "Approvals",
    summary: "Approve or reject",
    description: "The gate checks read, then the decision rules, before any write. Users need OWNER, ADMIN, EDITOR, or CLIENT. A CLIENT can approve only a post shared with them, and only while the share hash matches. An API key needs schedule for a post and reply for a reply. Approving a post requires a time on the decision or already on the post.",
    auth: "either",
    scope: "read",
    body: "Decision",
    successDescription: "The approval.",
    successSchema: "Approval",
    errors: [400, 401, 403, 404, 409],
  },
  {
    method: "get",
    path: "/v1/public/approvals/{token}",
    operationId: "readPublicApproval",
    tag: "Approvals",
    summary: "Read a public approval link",
    description: "No session. stale is true when the pending hash no longer matches the post.",
    auth: "public",
    successDescription: "The snapshot and whether it is stale.",
    successSchema: "PublicApproval",
    errors: [404],
  },
  {
    method: "post",
    path: "/v1/public/approvals/{token}",
    operationId: "decidePublicApproval",
    tag: "Approvals",
    summary: "Decide from a public link",
    description: "Acts as a client. Uses the time already stored on the post. A changed draft is 409.",
    auth: "public",
    body: "Decision",
    successDescription: "The approval.",
    successSchema: "Approval",
    errors: [400, 404, 409],
  },
  {
    method: "get",
    path: "/v1/public/media/{token}",
    operationId: "readPublicMedia",
    tag: "Media",
    summary: "Read a short-lived media file",
    description: "Networks that download a file fetch this URL. The desk publishes it as {APP_URL}/backend/v1/public/media/{token}. The grant lives in Redis for 15 minutes. Images and video are inline. Other types are attachments.",
    auth: "public",
    successDescription: "The file bytes.",
    successSchema: "Empty",
    successContentType: "application/octet-stream",
    errors: [404],
  },
  {
    method: "get",
    path: "/v1/inbox",
    operationId: "listInbox",
    tag: "Inbox",
    summary: "List inbox threads",
    description: "No row cap.",
    auth: "either",
    scope: "read",
    query: ["brandId"],
    successDescription: "Threads.",
    successSchema: "InboxList",
    errors: [401, 403],
  },
  {
    method: "post",
    path: "/v1/inbox/{id}/reply",
    operationId: "draftReply",
    tag: "Inbox",
    summary: "Save a reply draft",
    description: "queue defaults to true, which puts the reply in the approval queue.",
    auth: "either",
    scope: "reply",
    body: "Reply",
    successDescription: "The reply.",
    successSchema: "JsonObject",
    errors: [400, 401, 403, 404],
  },
  {
    method: "post",
    path: "/v1/inbox/{id}/send",
    operationId: "sendReply",
    tag: "Inbox",
    summary: "Send a reply",
    description: "Requires an approved hash match, unless the inbox agent is autonomous and the text was not held.",
    auth: "either",
    scope: "reply",
    successDescription: "The sent reply.",
    successSchema: "JsonObject",
    errors: [401, 403, 404, 409],
  },
  {
    method: "post",
    path: "/v1/media",
    operationId: "uploadMedia",
    tag: "Media",
    summary: "Upload a file",
    description: "Multipart file plus optional alt. MIME must be image/jpeg, image/png, image/webp, image/gif, video/mp4, or text/plain, must match the bytes, and must be 8 MB or smaller.",
    auth: "either",
    scope: "draft",
    cli: "media <file>",
    successStatus: 201,
    successDescription: "The media row, without the on-disk path.",
    successSchema: "Media",
    errors: [400, 401, 403, 413],
  },
  {
    method: "get",
    path: "/v1/media/{id}/raw",
    operationId: "readMedia",
    tag: "Media",
    summary: "Read an uploaded file",
    description: "Scoped to the workspace. Text is an attachment. The path must stay under DATA_DIR.",
    auth: "either",
    scope: "read",
    successDescription: "The file bytes.",
    successSchema: "Empty",
    successContentType: "application/octet-stream",
    errors: [401, 403, 404],
  },
  {
    method: "get",
    path: "/v1/agents",
    operationId: "listAgents",
    tag: "Agents",
    summary: "List agents",
    description: "Built-in roster plus custom agents in this workspace.",
    auth: "either",
    scope: "read",
    successDescription: "Agents.",
    successSchema: "AgentList",
    errors: [401, 403],
  },
  {
    method: "post",
    path: "/v1/agents/custom",
    operationId: "createCustomAgent",
    tag: "Agents",
    summary: "Create a custom agent",
    description: "Owner or admin session only. The stored ceiling is approve_to_publish.",
    auth: "manager",
    body: "CustomAgent",
    successStatus: 201,
    successDescription: "The custom agent.",
    successSchema: "JsonObject",
    errors: [400, 401, 403],
  },
  {
    method: "post",
    path: "/v1/agents/{key}/run",
    operationId: "runAgent",
    tag: "Agents",
    summary: "Run an agent",
    description: "The route checks read. The agent still cannot exceed the caller's scopes or its ceiling. idea and goal are copied into payload when payload is omitted.",
    auth: "either",
    scope: "read",
    body: "RunAgent",
    cli: 'agent <key> --brand <id> --idea "text"',
    successDescription: "The run.",
    successSchema: "JsonObject",
    errors: [400, 401, 403, 404],
  },
  {
    method: "get",
    path: "/v1/agent-runs",
    operationId: "listAgentRuns",
    tag: "Agents",
    summary: "List agent runs",
    description: "At most 40 runs, newest first, without steps.",
    auth: "either",
    scope: "read",
    limit: "40",
    successDescription: "Runs.",
    successSchema: "JsonList",
    errors: [401, 403],
  },
  {
    method: "get",
    path: "/v1/agent-runs/{id}",
    operationId: "getAgentRun",
    tag: "Agents",
    summary: "Get an agent run",
    description: "Includes steps.",
    auth: "either",
    scope: "read",
    successDescription: "The run.",
    successSchema: "JsonObject",
    errors: [401, 403, 404],
  },
  {
    method: "get",
    path: "/v1/analytics",
    operationId: "analytics",
    tag: "Analytics",
    summary: "Analytics JSON",
    description: "brandId is required. from and to default to the last 30 days. Missing snapshots are not invented.",
    auth: "either",
    scope: "read",
    query: ["brandId", "from", "to"],
    queryRequired: ["brandId"],
    cli: "analytics --brand <id>",
    successDescription: "The overview.",
    successSchema: "Analytics",
    errors: [400, 401, 403, 404],
  },
  {
    method: "get",
    path: "/v1/analytics/report.csv",
    operationId: "analyticsCsv",
    tag: "Analytics",
    summary: "Analytics CSV",
    description: "brandId is required. from and to are accepted and ignored. The file is always the last 30 days.",
    auth: "either",
    scope: "read",
    query: ["brandId", "from", "to"],
    queryRequired: ["brandId"],
    successDescription: "CSV.",
    successSchema: "Empty",
    successContentType: "text/csv",
    errors: [400, 401, 403],
  },
  {
    method: "get",
    path: "/v1/analytics/report.pdf",
    operationId: "analyticsPdf",
    tag: "Analytics",
    summary: "Analytics PDF",
    description: "brandId is required. from and to are accepted and ignored. The file is always the last 30 days.",
    auth: "either",
    scope: "read",
    query: ["brandId", "from", "to"],
    queryRequired: ["brandId"],
    successDescription: "PDF.",
    successSchema: "Empty",
    successContentType: "application/pdf",
    errors: [400, 401, 403],
  },
  {
    method: "get",
    path: "/v1/audit",
    operationId: "listAudit",
    tag: "Audit",
    summary: "Audit log",
    description: "At most 200 rows. Tokens are not stored.",
    auth: "either",
    scope: "read",
    limit: "200",
    successDescription: "Audit rows.",
    successSchema: "JsonList",
    errors: [401, 403],
  },
  {
    method: "get",
    path: "/v1/notifications",
    operationId: "listNotifications",
    tag: "Notifications",
    summary: "List notifications",
    description: "At most 40 rows for the signed-in user. No scope gate beyond being authenticated.",
    auth: "either",
    limit: "40",
    successDescription: "Notifications.",
    successSchema: "JsonList",
    errors: [401],
  },
  {
    method: "post",
    path: "/v1/notifications/{id}/read",
    operationId: "readNotification",
    tag: "Notifications",
    summary: "Mark a notification read",
    description: "Only the signed-in user's own row.",
    auth: "either",
    successDescription: "ok true.",
    successSchema: "Ok",
    errors: [401],
  },
  {
    method: "get",
    path: "/v1/guardrails",
    operationId: "getGuardrails",
    tag: "Settings",
    summary: "Read guardrails",
    description: "Registration creates defaults: maxPostsPerDay 12, maxRepliesPerHour 20, dailyBudgetCents 500, quiet hours 21 to 7. Banned phrases are enforced at publish and when the writer drafts. The daily model budget is enforced before a paid call. maxPostsPerDay, maxRepliesPerHour, and quiet hours are stored. The publisher does not read them.",
    auth: "either",
    scope: "read",
    successDescription: "The guardrail row, or null.",
    successSchema: "Guardrail",
    errors: [401, 403],
  },
  {
    method: "put",
    path: "/v1/guardrails",
    operationId: "updateGuardrails",
    tag: "Settings",
    summary: "Replace guardrails",
    description: "Owner or admin session. Omitted fields are written as the defaults, and an omitted bannedTopics becomes an empty list. The desk Save button sends only bannedTopics.",
    auth: "manager",
    body: "Guardrail",
    example: { bannedTopics: ["game-changer", "unlock"], maxPostsPerDay: 8 },
    successDescription: "The saved row.",
    successSchema: "Guardrail",
    errors: [400, 401, 403],
  },
  {
    method: "get",
    path: "/v1/llm",
    operationId: "getLlm",
    tag: "Settings",
    summary: "Read the model",
    description: "Returns provider, model, baseUrl, and hasKey. Never the key. Commented LLM_* variables in .env.example are not read.",
    auth: "either",
    scope: "read",
    successDescription: "The public model config.",
    successSchema: "LlmPublic",
    errors: [401, 403],
  },
  {
    method: "put",
    path: "/v1/llm",
    operationId: "updateLlm",
    tag: "Settings",
    summary: "Set the model",
    description: "Owner or admin session. The desk button sends only provider. apiKey, model, and baseUrl are set here. Omitting apiKey keeps the stored key. Loopback is allowed. Other private addresses need ALLOW_PRIVATE_LLM=true.",
    auth: "manager",
    body: "Llm",
    successDescription: "The public model config.",
    successSchema: "LlmPublic",
    errors: [400, 401, 403],
  },
  {
    method: "get",
    path: "/v1/api-keys",
    operationId: "listApiKeys",
    tag: "Settings",
    summary: "List API keys",
    description: "Owner or admin session. Tokens are not returned.",
    auth: "manager",
    successDescription: "Key metadata.",
    successSchema: "ApiKeyList",
    errors: [401, 403],
  },
  {
    method: "post",
    path: "/v1/api-keys",
    operationId: "createApiKey",
    tag: "Settings",
    summary: "Create an API key",
    description: "Owner or admin session. The nr_ token is shown once and stored as SHA-256. The key is bound to this workspace.",
    auth: "manager",
    body: "ApiKeyCreate",
    successStatus: 201,
    successDescription: "The token, once.",
    successSchema: "ApiKeyCreated",
    errors: [400, 401, 403],
  },
  {
    method: "delete",
    path: "/v1/api-keys/{id}",
    operationId: "deleteApiKey",
    tag: "Settings",
    summary: "Delete an API key",
    description: "Owner or admin session.",
    auth: "manager",
    successDescription: "ok true.",
    successSchema: "Ok",
    errors: [401, 403, 404],
  },
  {
    method: "get",
    path: "/v1/webhooks",
    operationId: "listWebhooks",
    tag: "Webhooks",
    summary: "List webhooks",
    description: "Secrets are not returned.",
    auth: "either",
    scope: "read",
    successDescription: "Endpoints.",
    successSchema: "WebhookList",
    errors: [401, 403],
  },
  {
    method: "post",
    path: "/v1/webhooks",
    operationId: "createWebhook",
    tag: "Webhooks",
    summary: "Create a webhook",
    description: `Owner or admin session. The secret is shown once. events must be * or one of: ${webhookEvents.join(", ")}. The URL must be https unless ALLOW_PRIVATE_WEBHOOKS=true.`,
    auth: "manager",
    body: "WebhookCreate",
    successStatus: 201,
    successDescription: "id, secret, url, and events.",
    successSchema: "WebhookCreated",
    errors: [400, 401, 403],
  },
  {
    method: "post",
    path: "/v1/webhooks/deliver",
    operationId: "deliverWebhooks",
    tag: "Webhooks",
    summary: "Deliver pending webhooks",
    description: "Owner or admin session. Sends pending deliveries for this workspace only. Up to 25 rows, 4 attempts.",
    auth: "manager",
    successDescription: "How many were delivered.",
    successSchema: "DeliverResult",
    errors: [401, 403],
  },
  {
    method: "get",
    path: "/v1/members",
    operationId: "listMembers",
    tag: "Members",
    summary: "List members",
    description: "Password hashes are not returned.",
    auth: "either",
    scope: "read",
    successDescription: "Members.",
    successSchema: "MemberList",
    errors: [401, 403],
  },
  {
    method: "post",
    path: "/v1/members",
    operationId: "addMember",
    tag: "Members",
    summary: "Add a member",
    description: "Owner or admin session. The person must already have an account. OWNER cannot be assigned here. This version does not send invite email.",
    auth: "manager",
    body: "Member",
    successDescription: "The membership.",
    successSchema: "JsonObject",
    errors: [400, 401, 403, 404],
  },
];

const extraSchemas: Record<string, Json> = {
  Error: {
    type: "object",
    required: ["error"],
    properties: {
      error: {
        type: "object",
        required: ["code", "message"],
        properties: { code: { type: "string" }, message: { type: "string" } },
      },
    },
  },
  Ok: { type: "object", required: ["ok"], properties: { ok: { type: "boolean" } } },
  Empty: { type: "object", additionalProperties: true },
  JsonObject: { type: "object", additionalProperties: true },
  JsonList: { type: "array", items: { type: "object", additionalProperties: true } },
  Health: {
    type: "object",
    properties: {
      ok: { type: "boolean" },
      name: { type: "string" },
      version: { type: "string" },
      devEncryptionKey: { type: "boolean" },
    },
  },
  Meta: { type: "object", additionalProperties: true },
  SessionUser: { type: "object", additionalProperties: true },
  Me: { type: "object", additionalProperties: true },
  Brand: { type: "object", additionalProperties: true },
  BrandList: { type: "array", items: { $ref: "#/components/schemas/Brand" } },
  Account: { type: "object", additionalProperties: true, description: "credentialsEnc is removed." },
  AccountList: { type: "array", items: { $ref: "#/components/schemas/Account" } },
  HealthReport: { type: "array", items: { type: "object", additionalProperties: true } },
  Post: { type: "object", additionalProperties: true },
  PostList: { type: "array", items: { $ref: "#/components/schemas/Post" } },
  Approval: { type: "object", additionalProperties: true },
  ApprovalList: { type: "array", items: { $ref: "#/components/schemas/Approval" } },
  ApprovalLinkCreated: {
    type: "object",
    required: ["token", "path"],
    properties: {
      token: { type: "string", description: "Shown once." },
      path: { type: "string" },
      expiresAt: { type: "string" },
    },
  },
  PublicApproval: { type: "object", additionalProperties: true },
  InboxList: { type: "array", items: { type: "object", additionalProperties: true } },
  Media: { type: "object", additionalProperties: true, description: "The on-disk path is removed." },
  AgentList: { type: "array", items: { type: "object", additionalProperties: true } },
  Analytics: { type: "object", additionalProperties: true },
  Guardrail: {
    type: "object",
    properties: {
      bannedTopics: { type: "array", items: { type: "string" } },
      maxPostsPerDay: { type: "integer" },
      maxRepliesPerHour: { type: "integer" },
      dailyBudgetCents: { type: "integer" },
      quietHoursStart: { type: "integer" },
      quietHoursEnd: { type: "integer" },
    },
  },
  LlmPublic: {
    type: "object",
    properties: {
      provider: { type: "string" },
      model: { type: "string" },
      baseUrl: { type: "string" },
      hasKey: { type: "boolean" },
    },
  },
  ApiKeyList: { type: "array", items: { type: "object", additionalProperties: true } },
  ApiKeyCreated: {
    type: "object",
    properties: {
      id: { type: "string" },
      token: { type: "string", description: "Shown once. Starts with nr_." },
      prefix: { type: "string" },
      scopes: { type: "array", items: { type: "string" } },
    },
  },
  WebhookList: { type: "array", items: { type: "object", additionalProperties: true } },
  WebhookCreated: {
    type: "object",
    required: ["id", "secret"],
    properties: {
      id: { type: "string" },
      secret: { type: "string", description: "Shown once. HMAC key." },
      url: { type: "string" },
      events: { type: "array", items: { type: "string" } },
    },
  },
  DeliverResult: { type: "object", required: ["delivered"], properties: { delivered: { type: "integer" } } },
  MemberList: { type: "array", items: { type: "object", additionalProperties: true } },
  RetryResults: { type: "object", properties: { results: { type: "array", items: { type: "object", additionalProperties: true } } } },
};

let cached: OpenApiDocument | undefined;

export function buildOpenApi(): OpenApiDocument {
  if (cached) return cached;
  const schemas: Record<string, Json> = {};
  for (const [name, schema] of Object.entries(bodySchemas)) schemas[name] = zodToJson(schema);
  if (isObject(schemas.WebhookCreate)) {
    const properties = schemas.WebhookCreate.properties;
    if (isObject(properties) && isObject(properties.events)) {
      properties.events = { ...properties.events, description: `Each item must be * or one of: ${webhookEvents.join(", ")}.` };
    }
  }
  for (const [name, schema] of Object.entries(extraSchemas)) schemas[name] = schema;
  const paths: Record<string, Record<string, Json>> = {};
  for (const op of ops) {
    const bucket = paths[op.path] ?? {};
    bucket[op.method] = operationObject(op);
    paths[op.path] = bucket;
  }
  cached = {
    openapi: "3.1.0",
    info: {
      title: `${product.name} API`,
      version: product.version,
      description: [
        product.pitch,
        "Authenticate with Authorization: Bearer nr_… or the nr_session cookie.",
        "Cookie mutations also send x-csrf-token equal to the nr_csrf cookie.",
        `Scopes: ${scopes.join(", ")}.`,
        "Settings routes require an owner or admin session. An API key cannot call them.",
        "List routes have no cursor. Caps are on each operation.",
        "Idempotent draft creation uses clientKey on the post body, unique per brand.",
        "Rate limits are Redis counters shared by every API process. If Redis is down, limited routes return 503.",
      ].join(" "),
    },
    servers: [{ url: "http://127.0.0.1:4000", description: "Local API. PORT or API_PORT, default 4000." }],
    tags: tagList(),
    paths,
    components: {
      schemas,
      securitySchemes: {
        bearer: { type: "http", scheme: "bearer", bearerFormat: "nr_", description: "API key. Shown once. Stored as SHA-256." },
        session: { type: "apiKey", in: "cookie", name: "nr_session", description: "httpOnly session. Secure when APP_URL is https." },
        csrf: { type: "apiKey", in: "header", name: "x-csrf-token", description: "Required on cookie mutations except auth, public, and health." },
      },
    },
  };
  return cached;
}

export function resetOpenApiCache(): void {
  cached = undefined;
}

export const documentationPaths: readonly string[] = Object.keys(buildOpenApi().paths)
  .map((path) => path.replace(/\{([^}]+)\}/g, ":$1"))
  .sort();

export function httpRoutesFromSource(source: string): { method: string; path: string }[] {
  const found: { method: string; path: string }[] = [];
  const re = /app\.(get|post|patch|put|delete)\(\s*"([^"]+)"/g;
  for (const match of source.matchAll(re)) {
    const method = match[1];
    const path = match[2];
    if (!method || !path) continue;
    found.push({ method, path: path.replace(/:([A-Za-z]+)/g, "{$1}") });
  }
  return found;
}

export function operationRecords(): { method: string; path: string; operationId: string; cli?: string }[] {
  return ops.map((op) => {
    const row: { method: string; path: string; operationId: string; cli?: string } = { method: op.method, path: op.path, operationId: op.operationId };
    if (op.cli) row.cli = op.cli;
    return row;
  });
}

function tagList(): { name: string; description: string }[] {
  const descriptions: Record<string, string> = {
    Service: "Health, product metadata, and this document.",
    MCP: "The stateless MCP endpoint.",
    Auth: "Registration, sessions, and the current user.",
    Brands: "Brands inside a workspace.",
    Accounts: "Network accounts and connection health.",
    Posts: "Drafts, approval submission, scheduling, and retries.",
    Approvals: "The queue, client shares, and public approval links.",
    Inbox: "Threads and replies.",
    Media: "Uploads stored on this server, and the 15-minute public file link.",
    Agents: "The desk roster and runs.",
    Analytics: "Stored metrics. Missing snapshots are not filled in.",
    Audit: "Who did what. Tokens are not stored.",
    Notifications: "Per-user notices.",
    Settings: "Guardrails, the model, and API keys. Session only.",
    Webhooks: "Signed event delivery.",
    Members: "People in the workspace.",
  };
  const names = [...new Set(ops.map((op) => op.tag))];
  return names.map((name) => ({ name, description: descriptions[name] ?? name }));
}

function operationObject(op: Op): Json {
  const parameters: Json[] = [];
  for (const name of pathParams(op.path)) {
    parameters.push({
      name,
      in: "path",
      required: true,
      schema: name === "token" ? { type: "string", minLength: 16, maxLength: 200 } : { type: "string", minLength: 1, maxLength: 80 },
      description: name === "token" ? "Unguessable token." : name === "key" ? "Builtin agent key, or a custom agent id." : "Row id.",
    });
  }
  for (const name of op.query ?? []) {
    const spec = queryParams[name];
    if (!spec) continue;
    parameters.push({
      name,
      in: "query",
      required: op.queryRequired?.includes(name) ?? false,
      description: spec.description,
      schema: spec.schema,
    });
  }
  if (op.auth === "either" || op.auth === "manager") {
    parameters.push({
      name: "x-workspace-id",
      in: "header",
      required: false,
      description: "Selects a membership. Defaults to the oldest. Ignored for API keys.",
      schema: { type: "string" },
    });
  }
  const successStatus = op.successStatus ?? 200;
  const contentType = op.successContentType ?? "application/json";
  const successContent: Json =
    contentType === "application/json"
      ? { [contentType]: { schema: { $ref: `#/components/schemas/${op.successSchema}` } } }
      : { [contentType]: { schema: { type: "string", format: "binary" } } };
  const includeBody = !(op.successSchema === "Empty" && contentType === "application/json");
  const responses: { [key: string]: Json } = {
    [String(successStatus)]: includeBody ? { description: op.successDescription, content: successContent } : { description: op.successDescription },
  };
  for (const code of op.errors) {
    responses[String(code)] = {
      description: errorText[code] ?? "Error",
      content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } },
    };
  }
  const object: { [key: string]: Json } = {
    operationId: op.operationId,
    tags: [op.tag],
    summary: op.summary,
    description: op.auth === "manager" ? `${op.description} Caller must be an owner or admin session.` : op.description,
    parameters,
    responses,
    security: securityFor(op),
  };
  if (op.body && op.method !== "get") {
    object.requestBody = {
      required: true,
      content: { "application/json": { schema: { $ref: `#/components/schemas/${op.body}` }, ...(op.example !== undefined ? { example: op.example } : {}) } },
    };
  } else if (op.path === "/v1/media" && op.method === "post") {
    object.requestBody = {
      required: true,
      content: {
        "multipart/form-data": {
          schema: { type: "object", required: ["file"], properties: { file: { type: "string", format: "binary" }, alt: { type: "string", maxLength: 300 } } },
        },
      },
    };
  } else if (op.example !== undefined) {
    object.requestBody = { required: true, content: { "application/json": { schema: { type: "object", additionalProperties: true }, example: op.example } } };
  }
  if (op.cli) object["x-cli"] = op.cli;
  if (op.limit) object["x-row-cap"] = op.limit;
  if (op.scope) object["x-scope"] = op.scope;
  object["x-auth"] = op.auth;
  return object;
}

function pathParams(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter(Boolean);
}

function securityFor(op: Op): Json {
  const write = op.method !== "get";
  const session: Json = write ? { session: [], csrf: [] } : { session: [] };
  if (op.auth === "public") return [];
  if (op.auth === "api-key") return [{ bearer: [] }];
  if (op.auth === "manager") return [session];
  return [{ bearer: [] }, session];
}

function zodToJson(schema: z.ZodType): Json {
  const converter = (z as unknown as { toJSONSchema?: (schema: z.ZodType, options?: { io?: "input" }) => unknown }).toJSONSchema;
  if (!converter) throw new Error("zod.toJSONSchema is required to generate the OpenAPI document.");
  let converted: unknown;
  try {
    converted = converter(schema, { io: "input" });
  } catch {
    converted = converter(schema);
  }
  const json = stripUndefined(converted);
  if (isObject(json)) delete json.$schema;
  return json;
}

function stripUndefined(value: unknown): Json {
  if (value === undefined || value === null) return null;
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return value;
  if (Array.isArray(value)) return value.map((item) => stripUndefined(item));
  if (typeof value === "object") {
    const out: { [key: string]: Json } = {};
    for (const [key, item] of Object.entries(value)) {
      if (item === undefined) continue;
      out[key] = stripUndefined(item);
    }
    return out;
  }
  return null;
}

function isObject(value: unknown): value is { [key: string]: Json } {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
