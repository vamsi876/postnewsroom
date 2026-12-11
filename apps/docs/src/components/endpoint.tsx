import Link from "next/link";
import { CodeTabs } from "./code-block";
import { SchemaView } from "./schema-view";
import { samplesFor } from "@/lib/samples";
import type { Json, Operation, Spec } from "@/lib/spec";
import { resolveRef } from "@/lib/spec";

export function Endpoint({ spec, op }: { spec: Spec; op: Operation }) {
  const samples = samplesFor(spec, op);
  const bodySchema = requestSchema(op);
  const responseEntries = responseList(op);
  return (
    <article className="endpoint">
      <p className="kicker">{op.tag}</p>
      <h1>
        <span className={`method method-${op.method}`}>{op.method}</span> <code className="path">{op.path}</code>
      </h1>
      <p className="deck">{op.summary}</p>
      <div className="chips">
        {op.scope ? <span className="chip">Scope {op.scope}</span> : null}
        <span className="chip">{authLabel(op.auth)}</span>
        {op.rowCap ? <span className="chip">At most {op.rowCap} rows</span> : null}
      </div>
      <p>{op.description}</p>
      <h2 id="code-samples">Code samples</h2>
      <CodeTabs samples={samples} />
      <h2 id="parameters">Parameters</h2>
      <ParameterTable parameters={op.parameters} />
      <h2 id="request">Request</h2>
      {bodySchema ? <SchemaView spec={spec} schema={bodySchema.schema} name={bodySchema.name} /> : <p className="muted">This call has no JSON body.</p>}
      <h2 id="response">Response</h2>
      {responseEntries.map((entry) => (
        <div key={entry.status}>
          <p>
            <strong>{entry.status}</strong> {entry.description}
          </p>
          {entry.schema ? <SchemaView spec={spec} schema={resolveRef(spec, entry.schema)} name={entry.name} /> : null}
        </div>
      ))}
      <h2 id="errors">Errors</h2>
      <ErrorTable responses={op.responses} />
    </article>
  );
}

export function ApiIndex({ spec }: { spec: Spec }) {
  const groups = new Map<string, Operation[]>();
  for (const op of spec.operations) {
    const list = groups.get(op.tag) ?? [];
    list.push(op);
    groups.set(op.tag, list);
  }
  return (
    <article>
      <p className="kicker">API reference</p>
      <h1>HTTP API</h1>
      <p className="deck">Generated from the OpenAPI document in this repo. A running API serves the same document at /openapi.json.</p>
      <p>{spec.info.description}</p>
      <p>
        Base URL on your machine: <code>{spec.servers[0]?.url ?? "http://127.0.0.1:4000"}</code>. Read{" "}
        <Link href="/guides/rest-api">authentication, errors, rate limits, idempotency, and pagination</Link> before you automate a publish.
      </p>
      {[...groups.entries()].map(([tag, items]) => (
        <section key={tag}>
          <h2 id={tag.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}>{tag}</h2>
          <ul className="endpoint-index">
            {items.map((op) => (
              <li key={op.operationId}>
                <Link href={`/api-reference/${op.operationId}`}>
                  <span className={`method method-${op.method}`}>{op.method}</span>
                  <code>{op.path}</code>
                  <span>{op.summary}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </article>
  );
}

function authLabel(auth: string): string {
  if (auth === "public") return "Public";
  if (auth === "api-key") return "API key";
  if (auth === "manager") return "Owner session";
  return "Key or session";
}

function requestSchema(op: Operation): { name: string; schema: Json } | undefined {
  const body = op.requestBody;
  if (!body || typeof body !== "object" || Array.isArray(body)) return undefined;
  const content = body.content;
  if (!content || typeof content !== "object" || Array.isArray(content)) return undefined;
  const json = content["application/json"] ?? content["multipart/form-data"];
  if (!json || typeof json !== "object" || Array.isArray(json) || !json.schema) return undefined;
  const schema = json.schema;
  if (!schema || typeof schema !== "object" || Array.isArray(schema)) return undefined;
  const ref = typeof schema.$ref === "string" ? schema.$ref.split("/").pop() : undefined;
  return { name: ref ?? "Body", schema };
}

function responseList(op: Operation): { status: string; description: string; schema?: Json; name?: string }[] {
  const responses = op.responses;
  if (!responses || typeof responses !== "object" || Array.isArray(responses)) return [];
  return Object.entries(responses).map(([status, value]) => {
    const entry = value && typeof value === "object" && !Array.isArray(value) ? value : {};
    const description = typeof entry.description === "string" ? entry.description : "";
    const content = entry.content;
    const json = content && typeof content === "object" && !Array.isArray(content) ? content["application/json"] : undefined;
    const schema = json && typeof json === "object" && !Array.isArray(json) ? json.schema : undefined;
    const name = schema && typeof schema === "object" && !Array.isArray(schema) && typeof schema.$ref === "string" ? schema.$ref.split("/").pop() : undefined;
    return { status, description, ...(schema ? { schema } : {}), ...(name ? { name } : {}) };
  });
}

function ParameterTable({ parameters }: { parameters: Json[] }) {
  if (!parameters.length) return <p className="muted">No parameters.</p>;
  return (
    <table>
      <thead>
        <tr>
          <th>Name</th>
          <th>In</th>
          <th>Required</th>
          <th>Description</th>
        </tr>
      </thead>
      <tbody>
        {parameters.map((param, index) => {
          const row = param && typeof param === "object" && !Array.isArray(param) ? param : {};
          return (
            <tr key={String(row.name ?? index)}>
              <td>
                <code>{String(row.name ?? "")}</code>
              </td>
              <td>{String(row.in ?? "")}</td>
              <td>{row.required === true ? "Yes" : "No"}</td>
              <td>{typeof row.description === "string" ? row.description : ""}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function ErrorTable({ responses }: { responses: Json }) {
  if (!responses || typeof responses !== "object" || Array.isArray(responses)) return null;
  const rows = Object.entries(responses).filter(([status]) => status.startsWith("4") || status.startsWith("5"));
  if (!rows.length) return <p className="muted">This call does not document an error response.</p>;
  return (
    <table>
      <thead>
        <tr>
          <th>Status</th>
          <th>Meaning</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([status, value]) => {
          const entry = value && typeof value === "object" && !Array.isArray(value) ? value : {};
          return (
            <tr key={status}>
              <td>{status}</td>
              <td>{typeof entry.description === "string" ? entry.description : ""}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
