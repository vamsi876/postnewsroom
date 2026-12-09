import type { Scope } from "@postnewsroom/shared";
import { DomainError } from "./errors";

export type Actor = {
  type: "user" | "agent" | "api_key" | "system" | "client_link";
  id: string;
  scopes: string[];
  role?: string;
  ip?: string;
};

export function requireScope(actor: Actor, scope: Scope): void {
  if (!actor.scopes.includes(scope)) {
    throw new DomainError("FORBIDDEN", `This action needs the “${scope}” scope.`, 403);
  }
}

export const systemActor = (scopes: string[]): Actor => ({
  type: "system",
  id: "system",
  scopes,
});
