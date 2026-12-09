"use client";

import { useEffect, useState } from "react";
import { agentRoster } from "@postnewsroom/shared/client";
import { api } from "@/lib/api";
import { useDesk } from "@/components/shell";
import type { Approval, Post, Run } from "@/lib/types";

export default function DeskPage() {
  const { me, brandId } = useDesk();
  const [posts, setPosts] = useState<Post[]>([]);
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [runs, setRuns] = useState<Run[]>([]);

  useEffect(() => {
    if (!brandId) return;
    api<Post[]>(`/v1/posts?brandId=${brandId}`).then(setPosts).catch(() => setPosts([]));
    api<Approval[]>("/v1/approvals?status=PENDING").then(setApprovals).catch(() => setApprovals([]));
    api<Run[]>("/v1/agent-runs").then(setRuns).catch(() => setRuns([]));
  }, [brandId]);

  const waiting = approvals.filter((item) => item.status === "PENDING");
  const live = posts.filter((post) => post.targets?.some((target) => target.permalink));
  const attention = posts.filter((post) => post.status === "NEEDS_ATTENTION" || post.status === "PARTIAL");

  return (
    <div>
      <p className="kicker">The desk</p>
      <h1 className="page-title">Good copy waits for {me?.user.name.split(" ")[0] ?? "you"}.</h1>
      <div className="roster" style={{ margin: "0.8rem 0" }}>
        {agentRoster.map((agent) => (
          <span key={agent.key} className="pill">
            {agent.name}
          </span>
        ))}
      </div>
      <div className="stats">
        <article className="card stat">
          <span className="muted">In the queue</span>
          <b>{waiting.length}</b>
        </article>
        <article className="card stat">
          <span className="muted">Verified live</span>
          <b>{live.length}</b>
        </article>
        <article className="card stat">
          <span className="muted">Needs an editor</span>
          <b>{attention.length}</b>
        </article>
        <article className="card stat">
          <span className="muted">Agent runs</span>
          <b>{runs.length}</b>
        </article>
      </div>
      <div className="cards">
        <section className="card pad">
          <div className="kicker">Copy queue</div>
          <div className="list" style={{ marginTop: "0.6rem" }}>
            {waiting.slice(0, 5).map((item) => (
              <article key={item.id} className="item">
                <strong>{item.kind}</strong>
                <div>{item.post?.title || item.post?.body || item.message?.body || item.note}</div>
                <div className="hash">{item.contentHash.slice(0, 12)} · {item.required ? "required" : "suggestion"}</div>
              </article>
            ))}
            {waiting.length === 0 && <p className="muted">The queue is clear.</p>}
          </div>
        </section>
        <section className="card pad">
          <div className="kicker">Slot</div>
          <div className="list" style={{ marginTop: "0.6rem" }}>
            {posts.slice(0, 6).map((post) => (
              <article key={post.id} className="item">
                <strong>{post.title || post.body.slice(0, 60)}</strong>
                <div className="muted">{post.status.replaceAll("_", " ").toLowerCase()}</div>
                {post.targets?.filter((target) => target.permalink).map((target) => (
                  <div key={target.id} className="hash">
                    {target.provider}: {target.permalink}
                  </div>
                ))}
                {post.targets?.filter((target) => target.lastError).map((target) => (
                  <div key={target.id} className="error">
                    {target.lastError}
                  </div>
                ))}
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
