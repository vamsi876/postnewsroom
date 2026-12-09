"use client";

import { useState } from "react";
import { providers } from "@postnewsroom/shared/client";
import { api } from "@/lib/api";
import { useDesk } from "@/components/shell";

const fields: Record<string, string[]> = {
  bluesky: ["identifier", "appPassword", "service"],
  mastodon: ["instanceUrl", "accessToken"],
  x: ["apiKey", "apiSecret", "accessToken", "accessSecret"],
  linkedin: ["accessToken", "authorUrn"],
};

export default function AccountsPage() {
  const { brandId, accounts, reloadAccounts } = useDesk();
  const [provider, setProvider] = useState("bluesky");
  const [creds, setCreds] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  return (
    <div>
      <div className="topbar">
        <h1 className="page-title">Wires</h1>
        <button className="btn ghost small" onClick={() => void api("/v1/accounts/health", { method: "POST" }).then(() => reloadAccounts())}>
          Check every wire
        </button>
      </div>
      <div className="list">
        {accounts.map((account) => (
          <article key={account.id} className="item">
            <div className="row">
              <strong>{account.displayName}</strong>
              <span className="pill">{account.provider}</span>
              <span className={`pill ${account.health === "HEALTHY" ? "good" : "warn"}`}>{account.health.toLowerCase()}</span>
              {account.isDemo && <span className="pill">demo</span>}
            </div>
            <div>@{account.handle}</div>
            <p className="muted">{account.healthDetail}</p>
          </article>
        ))}
      </div>
      <section className="card pad" style={{ marginTop: "1rem" }}>
        <h2 style={{ fontFamily: "var(--serif)" }}>Connect a wire</h2>
        <label className="field">
          <span>Network</span>
          <select value={provider} onChange={(event) => setProvider(event.target.value)}>
            {providers.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label} {item.adapter === "stub" ? "(adapter stub)" : ""}
              </option>
            ))}
          </select>
        </label>
        {(fields[provider] ?? []).map((key) => (
          <label key={key} className="field">
            <span>{key}</span>
            <input
              type={/password|secret|token/i.test(key) ? "password" : "text"}
              value={creds[key] ?? ""}
              onChange={(event) => setCreds((current) => ({ ...current, [key]: event.target.value }))}
            />
          </label>
        ))}
        {error && <p className="error">{error}</p>}
        {message && <p>{message}</p>}
        <div className="row">
          <button
            className="btn"
            onClick={async () => {
              setError("");
              try {
                await api("/v1/accounts", {
                  method: "POST",
                  body: JSON.stringify({ brandId, provider, credentials: creds }),
                });
                setMessage("Connected.");
                await reloadAccounts();
              } catch (reason) {
                setError(reason instanceof Error ? reason.message : "Could not connect");
              }
            }}
          >
            Connect
          </button>
          <button
            className="btn ghost"
            onClick={async () => {
              await api("/v1/accounts", { method: "POST", body: JSON.stringify({ brandId, provider, demo: true }) });
              setMessage("Demo wire added. Nothing leaves this server.");
              await reloadAccounts();
            }}
          >
            Add a demo wire
          </button>
        </div>
      </section>
    </div>
  );
}
