export class ApiError extends Error {
  code: string;
  constructor(message: string, code = "ERROR") {
    super(message);
    this.name = "ApiError";
    this.code = code;
  }
}

function csrf(): string {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(/(?:^|; )nr_csrf=([^;]+)/);
  return match?.[1] ? decodeURIComponent(match[1]) : "";
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  const token = csrf();
  if (token) headers.set("x-csrf-token", token);
  const workspace = typeof localStorage !== "undefined" ? localStorage.getItem("nr.workspace") : null;
  if (workspace) headers.set("x-workspace-id", workspace);
  if (init?.body && !(init.body instanceof FormData)) headers.set("content-type", "application/json");
  const response = await fetch(`/backend${path}`, { ...init, headers, credentials: "include" });
  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { error?: { message?: string; code?: string } } | null;
    throw new ApiError(data?.error?.message ?? response.statusText, data?.error?.code ?? "ERROR");
  }
  if (response.status === 204) return undefined as T;
  const type = response.headers.get("content-type") ?? "";
  if (type.includes("application/json")) return (await response.json()) as T;
  return (await response.blob()) as T;
}
