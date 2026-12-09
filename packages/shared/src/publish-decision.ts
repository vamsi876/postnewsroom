/**
 * Pure decision for the publisher. The invariant: never call create twice
 * unless we know the previous attempt never reached the network, or the
 * network can show us the record it already stored.
 */
export type PublishStep = "confirm" | "create" | "stop_ambiguous";

export function decidePublishStep(input: {
  externalId: string;
  foundExisting: boolean;
  createStartedAt: Date | string | null;
  canLookup: boolean;
}): PublishStep {
  if (input.externalId || input.foundExisting) return "confirm";
  if (input.createStartedAt && !input.canLookup) return "stop_ambiguous";
  return "create";
}

export type FailureClass = "safe" | "ambiguous" | "terminal";

/** A network that cannot be searched must not be created again after the request left the machine. */
export function retryDisposition(input: {
  retry: FailureClass;
  reachedNetwork: boolean;
  canLookup: boolean;
}): "requeue" | "stop" {
  if (input.retry !== "safe") return "stop";
  if (!input.reachedNetwork) return "requeue";
  if (input.canLookup) return "requeue";
  return "stop";
}

export type PlainFailure = {
  code: string;
  reason: string;
  fix: string;
  retry: FailureClass;
  /** False only when the request never left the machine. */
  reachedNetwork: boolean;
};

export function explainHttpFailure(input: {
  providerLabel: string;
  status: number;
  detail?: string;
}): PlainFailure {
  const detail = input.detail?.trim();
  const extra = detail ? ` The network said: ${detail.slice(0, 240)}` : "";
  if (input.status === 401) {
    return {
      code: "AUTH",
      reason: `${input.providerLabel} rejected the credentials, so nothing new was published.${extra}`,
      fix: "Reconnect the account. Queued posts stay put until the connection is healthy.",
      retry: "terminal",
      reachedNetwork: true,
    };
  }
  if (input.status === 403) {
    return {
      code: "FORBIDDEN",
      reason: `${input.providerLabel} refused permission to publish.${extra}`,
      fix: "Check the app’s scopes, then reconnect. We will not silently retry a forbidden post.",
      retry: "terminal",
      reachedNetwork: true,
    };
  }
  if (input.status === 429) {
    return {
      code: "RATE_LIMIT",
      reason: `${input.providerLabel} asked us to slow down. No post was created by this attempt.${extra}`,
      fix: "Wait for the automatic retry. It looks up the network before sending, so it cannot double-post.",
      retry: "safe",
      reachedNetwork: true,
    };
  }
  if (input.status >= 500) {
    return {
      code: "UPSTREAM",
      reason: `${input.providerLabel} returned an error after the request was sent. The post might exist, so it is not marked published and it will not be sent again automatically.${extra}`,
      fix: "Check the account. If the post is missing and this network supports lookup, use Retry. If it does not, compose a new draft only after you confirm nothing went live.",
      retry: "ambiguous",
      reachedNetwork: true,
    };
  }
  return {
    code: "REJECTED",
    reason: `${input.providerLabel} rejected the post before it went live.${extra}`,
    fix: "Read the reason, edit the draft, and submit it for approval again. The previous approval no longer applies.",
    retry: "terminal",
    reachedNetwork: true,
  };
}

export function explainNetworkDown(providerLabel: string): PlainFailure {
  return {
    code: "NETWORK",
    reason: `We could not reach ${providerLabel}. The request never left this server, so nothing was published.`,
    fix: "The queue will retry. A later attempt checks for an existing post before it creates one.",
    retry: "safe",
    reachedNetwork: false,
  };
}

export function explainUnverified(providerLabel: string): PlainFailure {
  return {
    code: "UNVERIFIED",
    reason: `${providerLabel} did not give us a public link, so this post is not marked published.`,
    fix: "Open the account and see if the post is visible. Retry only checks the saved id. It does not create a second post.",
    retry: "terminal",
    reachedNetwork: true,
  };
}

export function explainAmbiguous(providerLabel: string): PlainFailure {
  return {
    code: "AMBIGUOUS",
    reason: `A previous attempt reached ${providerLabel}, but we never stored a public id. We stopped so we would not publish a second copy.`,
    fix: "Look at the account. If the post is there, paste nothing — leave this target as needs attention and duplicate the draft only if you confirm it is missing.",
    retry: "ambiguous",
    reachedNetwork: true,
  };
}

export function explainTooLong(providerLabel: string, length: number, limit: number): PlainFailure {
  return {
    code: "TOO_LONG",
    reason: `The ${providerLabel} caption is ${length} and the limit is ${limit}. Nothing was sent.`,
    fix: "Shorten that network’s variant. Saving the edit cancels the old approval.",
    retry: "terminal",
    reachedNetwork: false,
  };
}
