"use client";

import { useEffect, useState } from "react";
import { scopes } from "@postnewsroom/shared/client";
import { api, ApiError } from "@/lib/api";
import { ErrorLine, PageHead } from "@/components/ui";

type KeyRow = { id: string; name: string; prefix: string; scopes: string[] };
type Member = { id: string; role: string; user: { email: string; name: string } };

export default function SettingsPage() {
  const [members, setMembers] = useState<Member[]>([]);
  const [keys, setKeys] = useState<KeyRow[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("EDITOR");
  const [keyName, setKeyName] = useState("Desk key");
  const [picked, setPicked] = useState<string[]>(["read", "draft"]);
  const [freshKey, setFreshKey] = useState("");
  const [banned, setBanned] = useState("game-changer, unlock");
  const [provider, setProvider] = useState("demo");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function load() {
    api<Member[]>("/v1/members").then(setMembers).catch(() => setMembers([]));
    api<KeyRow[]>("/v1/api-keys").then(setKeys).catch(() => setKeys([]));
    api<{ bannedTopics?: string[] }>("/v1/guardrails").then((row) => {
      if (row?.bannedTopics) setBanned(row.bannedTopics.join(", "));
    }).catch(() => undefined);
  }
  useEffect(load, []);

  return (
    <div>
      <PageHead kicker="Masthead" title="Settings" />
      <p className="muted">People, blocked phrases, the model, and API keys.</p>
      {message && <p>{message}</p>}
      <ErrorLine message={error} />
      {freshKey && <p className="hash">Copy this key now: {freshKey}</p>}
      <section className="card pad">
        <h2>People</h2>
        {members.map((member) => (
          <div key={member.id}>
            {member.user.name} · {member.user.email} · {member.role}
          </div>
        ))}
        <div className="row" style={{ marginTop: "0.6rem" }}>
          <input value={email} placeholder="email" onChange={(event) => setEmail(event.target.value)} />
          <select value={role} onChange={(event) => setRole(event.target.value)}>
            {["ADMIN", "EDITOR", "ANALYST", "CLIENT", "VIEWER"].map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <button
            className="btn small"
            onClick={async () => {
              setError("");
              try {
                await api("/v1/members", { method: "POST", body: JSON.stringify({ email, role }) });
                setMessage(`${email} can sign in with that role.`);
                setEmail("");
                load();
              } catch (reason) {
                setError(reason instanceof ApiError ? reason.message : "That person was not added.");
              }
            }}
          >
            Invite
          </button>
        </div>
      </section>
      <section className="card pad" style={{ marginTop: "0.8rem" }}>
        <h2>Blocked phrases</h2>
        <label className="field">
          <span>Banned phrases, comma separated</span>
          <input value={banned} onChange={(event) => setBanned(event.target.value)} />
        </label>
        <button
          className="btn ghost small"
          onClick={async () => {
            await api("/v1/guardrails", {
              method: "PUT",
              body: JSON.stringify({ bannedTopics: banned.split(",").map((item) => item.trim()).filter(Boolean) }),
            });
            setMessage("Guardrails saved.");
          }}
        >
          Save
        </button>
      </section>
      <section className="card pad" style={{ marginTop: "0.8rem" }}>
        <h2>Model</h2>
        <select value={provider} onChange={(event) => setProvider(event.target.value)}>
          {["demo", "openai", "anthropic", "xai", "ollama"].map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
        <button
          className="btn small"
          style={{ marginLeft: "0.5rem" }}
          onClick={async () => {
            await api("/v1/llm", { method: "PUT", body: JSON.stringify({ provider }) });
            setMessage(provider === "demo" ? "Using the built-in demo model." : "Model saved. Add a key in a follow-up if you have not.");
          }}
        >
          Use this model
        </button>
      </section>
      <section className="card pad" style={{ marginTop: "0.8rem" }}>
        <h2>API keys</h2>
        <p className="muted">Scopes: {scopes.join(", ")}. A draft key cannot schedule.</p>
        {keys.map((key) => (
          <div key={key.id}>
            {key.name} · {key.prefix}… · {key.scopes.join(", ")}
          </div>
        ))}
        <div className="row">
          {scopes.map((scope) => (
            <label key={scope}>
              <input
                type="checkbox"
                checked={picked.includes(scope)}
                onChange={(event) =>
                  setPicked((current) => (event.target.checked ? [...current, scope] : current.filter((item) => item !== scope)))
                }
              />{" "}
              {scope}
            </label>
          ))}
        </div>
        <div className="row">
          <input value={keyName} onChange={(event) => setKeyName(event.target.value)} />
          <button
            className="btn small"
            onClick={async () => {
              const created = await api<{ token: string }>("/v1/api-keys", {
                method: "POST",
                body: JSON.stringify({ name: keyName, scopes: picked }),
              });
              setFreshKey(created.token);
              load();
            }}
          >
            Create API key
          </button>
        </div>
      </section>
    </div>
  );
}
