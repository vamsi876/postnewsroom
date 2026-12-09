"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type View = {
  product: string;
  brand: string;
  label: string;
  post: { title: string; body: string; hash: string; variants: { provider: string; body: string }[]; scheduledAt: string | null };
  approval: { id: string; status: string; stale: boolean } | null;
  message?: string;
};

export default function ReviewPage() {
  const params = useParams<{ token: string }>();
  const [view, setView] = useState<View | null>(null);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  useEffect(() => {
    api<View>(`/v1/public/approvals/${params.token}`)
      .then(setView)
      .catch((reason: Error) => setError(reason.message));
  }, [params.token]);

  if (error) return <main className="auth"><p className="error">{error}</p></main>;
  if (!view) return <main className="auth"><p>Opening the story…</p></main>;

  return (
    <main className="auth">
      <div className="kicker">{view.product} · {view.brand}</div>
      <h1 className="page-title">{view.post.title || "A draft for you"}</h1>
      {view.message && <p className="error">{view.message}</p>}
      <p>{view.post.body}</p>
      {view.post.variants.map((variant) => (
        <p key={variant.provider}>
          <span className="pill">{variant.provider}</span> {variant.body}
        </p>
      ))}
      <p className="hash">This approval matches only the text above.</p>
      {view.approval?.stale && <p className="error">The draft changed after this link was sent. The approval was reset.</p>}
      {done && <p>{done}</p>}
      {view.approval?.status === "PENDING" && !view.approval.stale && (
        <div className="row">
          <button
            className="btn"
            onClick={async () => {
              await api(`/v1/public/approvals/${params.token}`, { method: "POST", body: JSON.stringify({ decision: "approve" }) });
              setDone("Approved. It will publish at the saved time.");
            }}
          >
            Approve this text
          </button>
          <button
            className="btn ghost"
            onClick={async () => {
              await api(`/v1/public/approvals/${params.token}`, { method: "POST", body: JSON.stringify({ decision: "reject" }) });
              setDone("Rejected. It will not be scheduled.");
            }}
          >
            Reject
          </button>
        </div>
      )}
    </main>
  );
}
