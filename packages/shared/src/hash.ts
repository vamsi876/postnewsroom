import { createHash } from "node:crypto";

export type HashInput = {
  body: string;
  variants: { provider: string; body: string }[];
  mediaIds: string[];
  accountIds: string[];
};

/** Approval is bound to this hash. A schedule time is deliberately not part of it. */
export function contentHash(input: HashInput): string {
  const payload = JSON.stringify({
    body: input.body,
    variants: [...input.variants]
      .map((item) => ({ provider: item.provider, body: item.body }))
      .sort((a, b) => a.provider.localeCompare(b.provider)),
    mediaIds: [...input.mediaIds].sort(),
    accountIds: [...input.accountIds].sort(),
  });
  return createHash("sha256").update(payload).digest("hex");
}

export { shortHash } from "./hash-label";
