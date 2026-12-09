"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useDesk } from "@/components/shell";
import { EmptyState, ErrorLine, PageHead } from "@/components/ui";
import type { Thread } from "@/lib/types";

export default function InboxPage() {
  const { brandId, accounts } = useDesk();
  const [threads, setThreads] = useState<Thread[]>([]);
  const [active, setActive] = useState<string>("");
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const thread = threads.find((item) => item.id === active) ?? threads[0];

  function load() {
    if (!brandId) return;
    api<Thread[]>(`/v1/inbox?brandId=${brandId}`)
      .then((rows) => {
        setThreads(rows);
        setActive((current) => current || rows[0]?.id || "");
      })
      .catch((reason: Error) => setError(reason.message));
  }
  useEffect(load, [brandId]);

  return (
    <div>
      <PageHead kicker="Replies" title="Inbox" />
      <ErrorLine message={error} />
      {!accounts.length && (
        <EmptyState title="No account to read yet" body="Echo reads replies after you connect an account." mascot="echo" action={<Link className="btn" href="/desk/accounts">Connect an account</Link>} />
      )}
      <div className="split card">
        <div>
          {threads.map((item) => (
            <button key={item.id} className="thread" data-active={item.id === thread?.id ? "true" : "false"} onClick={() => setActive(item.id)}>
              <strong>{item.authorName}</strong>
              <div className="muted">
                {item.provider} · {item.status.toLowerCase()}
              </div>
              <div>{item.preview}</div>
            </button>
          ))}
        </div>
        <div className="pad">
          {thread ? (
            <>
              <div className="kicker">{thread.authorHandle}</div>
              {thread.messages.map((message) => (
                <p key={message.id}>
                  <span className="pill">{message.direction.toLowerCase()}</span> {message.body}
                </p>
              ))}
              <label className="field">
                <span>Reply draft</span>
                <textarea value={body} onChange={(event) => setBody(event.target.value)} />
              </label>
              <button
                className="btn"
                onClick={async () => {
                  await api(`/v1/inbox/${thread.id}/reply`, { method: "POST", body: JSON.stringify({ body, queue: true }) });
                  setBody("");
                  load();
                }}
              >
                Save reply for approval
              </button>
            </>
          ) : (
            <p className="muted">No conversations yet. New replies from connected accounts will land here.</p>
          )}
        </div>
      </div>
    </div>
  );
}
