import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { NavGroup } from "./nav";

export type Json = null | string | number | boolean | Json[] | { [key: string]: Json };

export type Operation = {
  method: string;
  path: string;
  operationId: string;
  tag: string;
  summary: string;
  description: string;
  parameters: Json[];
  requestBody?: Json;
  responses: Json;
  auth: string;
  scope: string;
  rowCap: string;
  cli: string;
};

export type Spec = {
  info: { title?: string; version?: string; description?: string };
  servers: { url?: string; description?: string }[];
  tags: { name?: string; description?: string }[];
  operations: Operation[];
  schemas: Record<string, Json>;
};

export function loadSpec(): Spec {
  const file = join(process.cwd(), "openapi", "openapi.json");
  const raw = JSON.parse(readFileSync(file, "utf8")) as {
    info?: Spec["info"];
    servers?: Spec["servers"];
    tags?: Spec["tags"];
    paths?: Record<string, Record<string, Json>>;
    components?: { schemas?: Record<string, Json> };
  };
  const operations: Operation[] = [];
  for (const [path, methods] of Object.entries(raw.paths ?? {})) {
    for (const [method, value] of Object.entries(methods)) {
      if (!value || typeof value !== "object" || Array.isArray(value)) continue;
      const op = value as { [key: string]: Json };
      const tags = Array.isArray(op.tags) ? op.tags.filter((tag): tag is string => typeof tag === "string") : [];
      const cap = op["x-row-cap"];
      operations.push({
        method,
        path,
        operationId: typeof op.operationId === "string" ? op.operationId : `${method}_${path}`,
        tag: tags[0] ?? "Other",
        summary: typeof op.summary === "string" ? op.summary : path,
        description: typeof op.description === "string" ? op.description : "",
        parameters: Array.isArray(op.parameters) ? (op.parameters as Json[]) : [],
        ...(op.requestBody ? { requestBody: op.requestBody } : {}),
        responses: op.responses ?? {},
        auth: typeof op["x-auth"] === "string" ? op["x-auth"] : "",
        scope: typeof op["x-scope"] === "string" ? op["x-scope"] : "",
        rowCap: typeof cap === "number" ? String(cap) : typeof cap === "string" ? cap : "",
        cli: typeof op["x-cli"] === "string" ? op["x-cli"] : "",
      });
    }
  }
  return {
    info: raw.info ?? {},
    servers: raw.servers ?? [],
    tags: raw.tags ?? [],
    operations,
    schemas: raw.components?.schemas ?? {},
  };
}

export function operationById(spec: Spec, id: string): Operation | undefined {
  return spec.operations.find((op) => op.operationId === id);
}

export function apiNav(spec: Spec): NavGroup[] {
  const groups = new Map<string, NavGroup>();
  for (const tag of spec.tags) {
    if (!tag.name) continue;
    groups.set(tag.name, { title: tag.name, items: [] });
  }
  groups.set("Overview", { title: "Overview", items: [{ title: "Introduction", href: "/api-reference" }] });
  const ordered: NavGroup[] = [groups.get("Overview") ?? { title: "Overview", items: [] }];
  for (const op of spec.operations) {
    let group = groups.get(op.tag);
    if (!group) {
      group = { title: op.tag, items: [] };
      groups.set(op.tag, group);
    }
    if (!ordered.includes(group) && op.tag !== "Overview") ordered.push(group);
    group.items.push({ title: op.summary, href: `/api-reference/${op.operationId}` });
  }
  return ordered.filter((group) => group.items.length > 0);
}

export function resolveRef(spec: Spec, schema: Json): Json {
  if (!schema || typeof schema !== "object" || Array.isArray(schema)) return schema;
  const ref = schema.$ref;
  if (typeof ref !== "string") return schema;
  const name = ref.replace("#/components/schemas/", "");
  return spec.schemas[name] ?? schema;
}
