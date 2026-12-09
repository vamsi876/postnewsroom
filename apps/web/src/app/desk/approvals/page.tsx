"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Approval } from "@/lib/types";

export default function ApprovalsPage() {
  const [rows, setRows] = useState<Approval[]>([]);
  const [link, setLink] = useState("");
  const [error, setError] = useState("");

  function load() {
    api<Approval[]>("/v1/approvals").then(setRows).catch((reason: Error) => setError(reason.message));
  }
  useEffect(load, []);

  return (
    <div>
      <h1 className="page-title">Copy queue</h1>
      <p className="muted">An approval matches one hash. Change the draft and the approval dies.</p>
      {error && <p className="error">{error}</p>}
      {link && <p className="hash">Client link (no login): {link}</p>}
      <div className="list">
        {rows.map((item) => (
          <article key={item.id} className="item">
            <div className="row">
              <span className={`pill ${item.status === "PENDING" ? "warn" : item.status === "APPROVED" ? "good" : "bad"}`}>
                {item.status.toLowerCase()}
              </span>
              <span className="kicker">{item.kind}</span>
              <span className="hash">{item.contentHash.slice(0, 12)}</span>
            </div>
            <p>{item.post?.body || item.message?.body || item.note}</p>
            {item.status === "PENDING" && (
              <div className="row">
                <button
                  className="btn small"
                  onClick={async () => {
                    await api(`/v1/approvals/${item.id}`, { method: "POST", body: JSON.stringify({ decision: "approve" }) });
                    load();
                  }}
                >
                  Approve
                </button>
                <button
                  className="btn ghost small"
                  onClick={async () => {
                    await api(`/v1/approvals/${item.id}`, { method: "POST", body: JSON.stringify({ decision: "reject" }) });
                    load();
                  }}
                >
                  Spike it
                </button>
                {item.post?.id && (
                  <button
                    className="btn ghost small"
                    onClick={async () => {
                      const created = await api<{ path: string }>(`/v1/posts/${item.post!.id}/link`, {
                        method: "POST",
                        body: JSON.stringify({ label: "Client" }),
                      });
                      setLink(`${window.location.origin}${created.path}`);
                    }}
                  >
                    Client link
                  </button>
                )}
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
