export type Brand = {
  id: string;
  name: string;
  slug: string;
  timezone: string;
  goals: string;
  pillars: string[];
  voice: {
    tone?: string;
    principles?: string[];
    avoid?: string[];
    exemplars?: string[];
    avgLength?: number;
    learnedSummary?: string;
  };
  accounts?: Account[];
  bestHours?: number[];
};

export type Account = {
  id: string;
  brandId: string;
  provider: string;
  handle: string;
  displayName: string;
  status: string;
  health: string;
  healthDetail: string;
  isDemo: boolean;
  tokenExpiresAt?: string | null;
};

export type Variant = { provider: string; body: string };

export type Target = {
  id: string;
  provider: string;
  status: string;
  permalink: string;
  lastError: string;
  suggestedFix: string;
  externalId: string;
};

export type Post = {
  id: string;
  brandId: string;
  title: string;
  body: string;
  status: string;
  contentHash: string;
  accountIds: string[];
  scheduledAt: string | null;
  variants: Variant[];
  targets: Target[];
};

export type Me = {
  user: { id: string; name: string; email: string };
  role: string | null;
  scopes: string[];
  memberships: { role: string; workspace: { id: string; name: string }; brands: Brand[] }[];
};

export type Approval = {
  id: string;
  kind: string;
  status: string;
  required: boolean;
  contentHash: string;
  note: string;
  post?: Post | null;
  message?: { id: string; body: string; thread?: { authorName: string; preview: string } } | null;
};

export type Thread = {
  id: string;
  provider: string;
  authorName: string;
  authorHandle: string;
  preview: string;
  status: string;
  messages: { id: string; direction: string; body: string; status: string }[];
};

export type AgentInfo = {
  key: string;
  name: string;
  job: string;
  status: string;
  defaultAutonomy: string;
  scopes: string[];
};

export type Run = {
  id: string;
  agentKey: string;
  status: string;
  autonomy: string;
  model: string;
  startedAt: string;
  output: unknown;
};
