const SECRET_KEYS = new Set(["credentialsEnc", "passwordHash", "secretEnc", "apiKeyEnc", "tokenHash"]);

/** Drop stored secrets and on-disk media paths before a value leaves the server. */
export function redactForClient<T>(value: T): T {
  return walk(value) as T;
}

function walk(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => walk(item));
  if (!value || typeof value !== "object") return value;
  if (value instanceof Date) return value;
  const record = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(record)) {
    if (SECRET_KEYS.has(key)) continue;
    out[key] = walk(item);
  }
  if (typeof record.mime === "string" && "path" in out) delete out.path;
  return out;
}
