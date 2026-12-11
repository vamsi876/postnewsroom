import type { Json, Spec } from "@/lib/spec";
import { resolveRef } from "@/lib/spec";

export function SchemaView({ spec, schema, name }: { spec: Spec; schema: Json; name?: string }) {
  const resolved = resolveRef(spec, schema);
  if (!resolved || typeof resolved !== "object" || Array.isArray(resolved)) return null;
  const properties = resolved.properties;
  if (!properties || typeof properties !== "object" || Array.isArray(properties)) {
    return (
      <p className="muted">
        {name ? <code>{name}</code> : "Schema"} · {typeName(resolved)}
      </p>
    );
  }
  const required = new Set(Array.isArray(resolved.required) ? resolved.required.filter((item): item is string => typeof item === "string") : []);
  return (
    <div className="schema">
      {name ? <p className="kicker">{name}</p> : null}
      <table>
        <thead>
          <tr>
            <th>Field</th>
            <th>Type</th>
            <th>Required</th>
            <th>Description</th>
          </tr>
        </thead>
        <tbody>
          {Object.entries(properties).map(([key, value]) => {
            const prop = value && typeof value === "object" && !Array.isArray(value) ? value : {};
            return (
              <tr key={key}>
                <td>
                  <code>{key}</code>
                </td>
                <td>
                  <code>{typeName(prop)}</code>
                </td>
                <td>{required.has(key) ? "Yes" : "No"}</td>
                <td>{typeof prop.description === "string" ? prop.description : ""}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function typeName(schema: { [key: string]: Json }): string {
  if (typeof schema.$ref === "string") return schema.$ref.split("/").pop() ?? "object";
  if (typeof schema.type === "string") {
    if (schema.type === "array") {
      const items = schema.items;
      const item = items && typeof items === "object" && !Array.isArray(items) ? typeName(items) : "value";
      return `${item}[]`;
    }
    return schema.type;
  }
  if (Array.isArray(schema.type)) return schema.type.filter((item): item is string => typeof item === "string").join(" | ");
  return "object";
}
