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
  const rows = Object.entries(properties).map(([key, value]) => {
    const prop = value && typeof value === "object" && !Array.isArray(value) ? value : {};
    return {
      key,
      type: typeName(prop),
      required: required.has(key),
      description: typeof prop.description === "string" ? prop.description : "",
    };
  });
  const showDescription = rows.some((row) => row.description);
  return (
    <div className="schema">
      {name ? <p className="kicker">{name}</p> : null}
      <table>
        <thead>
          <tr>
            <th>Field</th>
            <th>Type</th>
            <th>Required</th>
            {showDescription ? <th>Description</th> : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <td>
                <code>{row.key}</code>
              </td>
              <td>
                <code>{row.type}</code>
              </td>
              <td>{row.required ? "Yes" : "No"}</td>
              {showDescription ? <td>{row.description}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function typeName(schema: { [key: string]: Json }): string {
  if (typeof schema.$ref === "string") return schema.$ref.split("/").pop() ?? "object";
  if (Array.isArray(schema.anyOf)) {
    const parts = schema.anyOf
      .filter((item): item is { [key: string]: Json } => !!item && typeof item === "object" && !Array.isArray(item))
      .map((item) => typeName(item));
    return parts.length ? parts.join(" | ") : "value";
  }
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
