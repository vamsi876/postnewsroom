export const statusLabel: Record<string, string> = {
  DRAFT: "Draft",
  PENDING_APPROVAL: "Waiting for approval",
  SCHEDULED: "Scheduled",
  PUBLISHING: "Publishing",
  PUBLISHED: "Published",
  PARTIAL: "Partly published",
  NEEDS_ATTENTION: "Needs attention",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  INVALIDATED: "Out of date",
  PENDING: "Waiting",
  OPEN: "Open",
};

export const agentAction: Record<string, string> = {
  creator: "Write a draft",
  planner: "Plan the week",
  coordinator: "Assign the week",
  brand_voice: "Learn the voice",
  trend_scout: "Suggest timely posts",
  competitor_watch: "Watch competitors",
  publisher: "Publish approved posts",
  inbox: "Draft replies",
  insights: "Summarize results",
  connection_health: "Check connections",
};

export function explainError(message: string, code = ""): { sentence: string; fix?: { label: string; href: string } } {
  const sentence = /[.!?]$/.test(message) ? message : `${message}.`;
  if (code === "CSRF" || /reload the page/i.test(message)) {
    return { sentence, fix: { label: "Reload this page", href: "" } };
  }
  if (code === "AUTH" || /sign in/i.test(message)) return { sentence, fix: { label: "Sign in", href: "/login" } };
  if (code === "APPROVAL_REQUIRED" || /approve this exact/i.test(message)) {
    return { sentence, fix: { label: "Open approvals", href: "/desk/approvals" } };
  }
  if (/connect an account|not on this brand|demo accounts/i.test(message)) {
    return { sentence, fix: { label: "Go to accounts", href: "/desk/accounts" } };
  }
  if (/choose a brand|not in this workspace/i.test(message)) {
    return { sentence, fix: { label: "Back to home", href: "/desk" } };
  }
  return { sentence };
}

export function toDateTimeLocal(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function browserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}
