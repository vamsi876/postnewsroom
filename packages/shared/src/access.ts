export const roles = ["OWNER", "ADMIN", "EDITOR", "ANALYST", "CLIENT", "VIEWER"] as const;
export type Role = (typeof roles)[number];

export const scopes = ["read", "draft", "schedule", "publish", "reply", "spend"] as const;
export type Scope = (typeof scopes)[number];

export const autonomies = ["suggest", "approve_to_publish", "autonomous"] as const;
export type Autonomy = (typeof autonomies)[number];

const autonomyRank: Record<Autonomy, number> = {
  suggest: 0,
  approve_to_publish: 1,
  autonomous: 2,
};

export function scopesForRole(role: Role): Scope[] {
  switch (role) {
    case "OWNER":
    case "ADMIN":
      return [...scopes];
    case "EDITOR":
      return ["read", "draft", "schedule", "reply"];
    case "ANALYST":
    case "CLIENT":
    case "VIEWER":
      return ["read"];
  }
}

export function hasScope(held: readonly string[], needed: Scope): boolean {
  return held.includes(needed);
}

export function capAutonomy(requested: Autonomy, ceiling: Autonomy): Autonomy {
  return autonomyRank[requested] <= autonomyRank[ceiling] ? requested : ceiling;
}

/** Trend-jacking and anything marked approval-only never runs fully autonomous. */
export function clampToAgentCeiling(autonomy: Autonomy, ceiling: Autonomy): Autonomy {
  return capAutonomy(autonomy, ceiling);
}

export function canDecideApproval(role: Role): boolean {
  return role === "OWNER" || role === "ADMIN" || role === "EDITOR" || role === "CLIENT";
}

export function canManageWorkspace(role: Role): boolean {
  return role === "OWNER" || role === "ADMIN";
}

export type SideEffect = "draft" | "schedule" | "reply" | "publish";

export type Effect = "record" | "queue" | "execute";

/**
 * suggest: write a draft and leave a non-blocking suggestion in the queue.
 * approve_to_publish: the action waits in the queue.
 * autonomous: do it, unless a later guardrail refuses.
 */
export function effectFor(autonomy: Autonomy, action: SideEffect): Effect {
  if (action === "draft") return "record";
  if (autonomy === "suggest") return "record";
  if (autonomy === "approve_to_publish") return "queue";
  return "execute";
}

export function isRole(value: string): value is Role {
  return (roles as readonly string[]).includes(value);
}

export function isScope(value: string): value is Scope {
  return (scopes as readonly string[]).includes(value);
}

export function isAutonomy(value: string): value is Autonomy {
  return (autonomies as readonly string[]).includes(value);
}
