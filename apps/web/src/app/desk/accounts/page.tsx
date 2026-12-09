"use client";

import { useState } from "react";
import { providers } from "@postnewsroom/shared/client";
import { api, ApiError } from "@/lib/api";
import { useDesk } from "@/components/shell";
import { EmptyState, ErrorLine, PageHead } from "@/components/ui";

const fields: Record<string, string[]> = {
  bluesky: ["identifier", "appPassword", "service"],
  mastodon: ["instanceUrl", "accessToken"],
  x: ["apiKey", "apiSecret", "accessToken", "accessSecret"],
  linkedin: ["accessToken", "authorUrn"],
};

export default function AccountsPage() {
  const { brandId, accounts, reloadAccounts, toast } = useDesk();
  const [provider, setProvider] = useState("bluesky");
  const [creds, setCreds] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");

  return (
    <div>
      <PageHead
        kicker="Wires"
        title="Accounts"
        action={
          <button className="btn ghost small" onClick={() => void api("/v1/accounts/health", { method: "POST" }).then(() => reloadAccounts())}>
            Check connections
          </button>
        }
      />
      {accounts.length === 0 && (
        <EmptyState
          title="No accounts yet"
          body="Beacon can watch a practice account that never leaves this server. Connect a real network when you are ready."
          mascot="beacon"
          action={
            <button
              className="btn"
              onClick={async () => {
                await api("/v1/accounts", { method: "POST", body: JSON.stringify({ brandId, provider, demo: true }) });
                toast("Practice account added. It stays on this server.");
                await reloadAccounts();
              }}
            >
              Add a practice account
            </button>
          }
        />
      )}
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
        <h2 style={{ fontFamily: "var(--serif)" }}>Connect an account</h2>
        <label className="field">
          <span>Network</span>
          <select value={provider} onChange={(event) => setProvider(event.target.value)}>
            {providers.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label} {item.adapter === "stub" ? "(not available yet)" : ""}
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
        <ErrorLine message={error} code={code} />
        {message && <p>{message}</p>}
        <div className="row">
          <button
            className={accounts.length ? "btn" : "btn ghost"}
            onClick={async () => {
              setError("");
              setCode("");
              try {
                await api("/v1/accounts", {
                  method: "POST",
                  body: JSON.stringify({ brandId, provider, credentials: creds }),
                });
                setMessage("Connected. The token is stored encrypted.");
                await reloadAccounts();
              } catch (reason) {
                if (reason instanceof ApiError) {
                  setError(reason.message);
                  setCode(reason.code);
                } else setError("The account was not connected.");
              }
            }}
          >
            Connect
          </button>
          {accounts.length > 0 && (
            <button
              className="btn ghost"
              onClick={async () => {
                await api("/v1/accounts", { method: "POST", body: JSON.stringify({ brandId, provider, demo: true }) });
                toast("Practice account added.");
                await reloadAccounts();
              }}
            >
              Add a practice account
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
