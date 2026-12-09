import { explainHttpFailure, explainNetworkDown } from "@postnewsroom/shared";
import { EgressError, safeFetch } from "./egress";
import { ProviderRequestError } from "./errors";

export type Exchange = {
  status: number;
  text: string;
  json: unknown;
  headers: Headers;
};

export async function exchange(options: {
  fetchImpl: typeof fetch;
  providerLabel: string;
  url: string;
  method: string;
  headers?: Record<string, string>;
  body?: string | Buffer | Uint8Array | FormData;
  tolerate?: number[];
}): Promise<Exchange> {
  let response: Response;
  try {
    const body = options.body;
    const payload =
      typeof body === "string" || body === undefined || body instanceof Uint8Array || body instanceof FormData
        ? body
        : new Uint8Array(body);
    response = await safeFetch(
      options.fetchImpl,
      options.url,
      {
        method: options.method,
        headers: options.headers,
        body: payload,
        signal: AbortSignal.timeout(25_000),
      },
      "provider",
    );
  } catch (error) {
    if (error instanceof EgressError || error instanceof ProviderRequestError) {
      if (error instanceof ProviderRequestError) throw error;
      throw new ProviderRequestError({
        code: "SSRF",
        reason: "That network address is not public, so nothing was sent.",
        fix: "Use the official host for this network. Private and link-local addresses are refused.",
        retry: "terminal",
        reachedNetwork: false,
      });
    }
    throw new ProviderRequestError(explainNetworkDown(options.providerLabel));
  }
  const text = await response.text();
  let json: unknown = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }
  const tolerated = options.tolerate ?? [];
  if (response.status >= 400 && !tolerated.includes(response.status)) {
    throw new ProviderRequestError(
      explainHttpFailure({ providerLabel: options.providerLabel, status: response.status, detail: detailFrom(json, text) }),
    );
  }
  return { status: response.status, text, json, headers: response.headers };
}

function detailFrom(json: unknown, text: string): string {
  if (json && typeof json === "object") {
    const record = json as Record<string, unknown>;
    const error = record.error;
    if (error && typeof error === "object") {
      const message = (error as { message?: unknown }).message;
      if (typeof message === "string") return message;
    }
    const message = record.message ?? record.error_description ?? record.detail;
    if (typeof message === "string") return message;
    if (typeof error === "string") return error;
  }
  return text.slice(0, 300);
}
