"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useDesk } from "@/components/shell";
import { EmptyState, ErrorLine, PageHead } from "@/components/ui";
import type { Approval } from "@/lib/types";

type Member = { role: string; user: { email: string; name: string } };

export default function ApprovalsPage() {
  const [rows, setRows] = useState<Approval[]>([]);
  const [clients, setClients] = useState<Member[]>([]);
  const [shareEmail, setShareEmail] = useState("");
  const [link, setLink] = useState("");
  const [error, setError] = useState("");
  const { toast } = useDesk();

  function load() {
    api<Approval[]>("/v1/approvals").then(setRows).catch((reason: Error) => setError(reason.message));
    api<Member[]>("/v1/members")
      .then((members) => setClients(members.filter((member) => member.role === "CLIENT")))
      .catch(() => setClients([]));
  }
  useEffect(load, []);

  return (
    <div>
      <PageHead kicker="Copy queue" title="Approvals" />
      <p className="muted">Approving schedules this exact text. If you edit it afterward, the approval no longer counts.</p>
      <ErrorLine message={error} />
      {link && <p className="hash">Approval link, no login required: {link}</p>}
      {rows.length === 0 && (
        <EmptyState title="Nothing to approve" body="Write a post and submit it. Scoop will hold it here until you say yes." mascot="scoop" action={<Link className="btn" href="/desk/compose">Write a post</Link>} />
      )}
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
                    toast("Approved. It will publish at the saved time.");
                    load();
                  }}
                >
                  Approve
                </button>
                <button
                  className="btn ghost small"
                  onClick={() => {
                    const timer = window.setTimeout(() => {
                      void api(`/v1/approvals/${item.id}`, { method: "POST", body: JSON.stringify({ decision: "reject" }) }).then(load);
                    }, 4000);
                    toast("Rejected. It will not be scheduled.", () => window.clearTimeout(timer));
                  }}
                >
                  Reject
                </button>
                {item.post?.id && (
                  <>
                    {clients.length > 0 && (
                      <label className="field">
                        <span>Client</span>
                        <select value={shareEmail} aria-label="Client" onChange={(event) => setShareEmail(event.target.value)}>
                          <option value="">Link only</option>
                          {clients.map((member) => (
                            <option key={member.user.email} value={member.user.email}>
                              {member.user.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    <button
                      className="btn ghost small"
                      onClick={async () => {
                        const created = await api<{ path: string }>(`/v1/posts/${item.post!.id}/link`, {
                          method: "POST",
                          body: JSON.stringify({ label: "Client", ...(shareEmail ? { email: shareEmail } : {}) }),
                        });
                        setLink(`${window.location.origin}${created.path}`);
                        toast(shareEmail ? "Shared with that client, and the link is on this page." : "Approval link copied to the page. Send it to the client.");
                      }}
                    >
                      {shareEmail ? "Share this draft" : "Copy approval link"}
                    </button>
                  </>
                )}
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
