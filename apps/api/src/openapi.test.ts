import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { webhookEvents } from "@postnewsroom/shared";
import { buildOpenApi, httpRoutesFromSource, operationRecords } from "./openapi";

describe("openapi", () => {
  it("matches the route table in app.ts", () => {
    const source = readFileSync(new URL("./app.ts", import.meta.url), "utf8");
    const routes = httpRoutesFromSource(source);
    const spec = buildOpenApi();
    const documented = new Set<string>();
    for (const [path, methods] of Object.entries(spec.paths)) {
      for (const method of Object.keys(methods)) documented.add(`${method} ${path}`);
    }
    const actual = new Set(routes.map((route) => `${route.method} ${route.path}`));
    expect([...actual].sort()).toEqual([...documented].sort());
    expect(routes.length).toBeGreaterThan(40);
  });

  it("keeps clientKey on post create and the real webhook events", () => {
    const spec = buildOpenApi();
    const post = spec.paths["/v1/posts"]?.post as { requestBody?: { content?: { "application/json"?: { schema?: { $ref?: string } } } } };
    expect(post?.requestBody?.content?.["application/json"]?.schema?.$ref).toBe("#/components/schemas/PostCreate");
    const create = spec.components.schemas.PostCreate as { properties?: { clientKey?: unknown } };
    expect(create.properties?.clientKey).toBeTruthy();
    const hook = spec.paths["/v1/webhooks"]?.post as { description?: string };
    for (const event of webhookEvents) expect(hook.description).toContain(event);
    expect(spec.paths["/v1/public/media/{token}"]?.get).toBeTruthy();
    expect(spec.paths["/health"]?.post).toBeUndefined();
  });

  it("only advertises CLI commands the binary implements", () => {
    const cli = readFileSync(new URL("../../cli/src/index.ts", import.meta.url), "utf8");
    for (const op of operationRecords()) {
      if (!op.cli) continue;
      const command = op.cli.split(" ")[0] ?? "";
      expect(cli).toContain(`command === "${command}"`);
    }
  });
});
