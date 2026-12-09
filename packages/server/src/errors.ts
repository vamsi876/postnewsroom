import type { PlainFailure } from "@postnewsroom/shared";

export class DomainError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.name = "DomainError";
    this.code = code;
    this.status = status;
  }
}

export class ProviderRequestError extends Error {
  readonly failure: PlainFailure;

  constructor(failure: PlainFailure) {
    super(failure.reason);
    this.name = "ProviderRequestError";
    this.failure = failure;
  }
}
