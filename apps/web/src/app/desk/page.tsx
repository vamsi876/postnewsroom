"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { browserTimeZone, statusLabel } from "@/lib/copy";
import { useDesk } from "@/components/shell";
import { EmptyState, ErrorLine } from "@/components/ui";
import type { Approval, Post, Run } from "@/lib/types";

export default function DeskPage() {
  const { me, brandId, brands, accounts, reloadBrands } = useDesk();
  const [posts, setPosts] = useState<Post[]>([]);
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [runs, setRuns] = useState<Run[]>([]);
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!brandId) return;
    api<Post[]>(`/v1/posts?brandId=${brandId}`).then(setPosts).catch(() => setPosts([]));
    api<Approval[]>("/v1/approvals?status=PENDING").then(setApprovals).catch(() => setApprovals([]));
    api<Run[]>("/v1/agent-runs").then(setRuns).catch(() => setRuns([]));
  }, [brandId]);

  const waiting = approvals.filter((item) => item.status === "PENDING");
  const live = posts.filter((post) => post.targets?.some((target) => target.permalink));
  const attention = posts.filter((post) => post.status === "NEEDS_ATTENTION" || post.status === "PARTIAL");
  const steps = [
    { done: brands.length > 0, label: "Name the brand", href: "/desk", action: "Create the brand" },
    { done: accounts.length > 0, label: "Connect an account", href: "/desk/accounts", action: "Connect an account" },
    { done: posts.length > 0, label: "Write a post", href: "/desk/compose", action: "Write your first post" },
    { done: runs.length > 0, label: "Turn on an agent", href: "/desk/agents", action: "Turn on an agent" },
    { done: waiting.length === 0 && posts.some((post) => post.status === "SCHEDULED" || post.status === "PUBLISHED"), label: "Approve the text", href: "/desk/approvals", action: "Review approvals" },
  ];
  const next = steps.find((step) => !step.done) ?? (waiting.length ? { done: false, label: "Approve the text", href: "/desk/approvals", action: "Review approvals" } : { done: true, label: "Write another post", href: "/desk/compose", action: "Write a post" });

  return (
    <div>
      <p className="kicker">The desk · about 60 seconds</p>
      <h1 className="page-title">{me?.user.name.split(" ")[0] ?? "You"}, here is what needs you.</h1>
      <section className="card pad check">
        <div className="agent-row">
          <img className="mascot sm" src="/mascots/scoop.svg" alt="" />
          <div>
            <strong>First minute</strong>
            <p className="muted">Scoop will not publish anything until you approve the exact text.</p>
          </div>
        </div>
        <ol>
          {steps.map((step) => (
            <li key={step.label} data-done={step.done ? "true" : "false"}>
              {step.done ? "Done" : "Next"} · {step.label}
            </li>
          ))}
        </ol>
        {!brands.length ? (
          <form
            className="row"
            onSubmit={async (event) => {
              event.preventDefault();
              setError("");
              try {
                await api("/v1/brands", {
                  method: "POST",
                  body: JSON.stringify({ name: name || "My brand", timezone: browserTimeZone() }),
                });
                await reloadBrands();
              } catch (reason) {
                setError(reason instanceof ApiError ? reason.message : "The brand was not created.");
              }
            }}
          >
            <input value={name} placeholder="Brand name" aria-label="Brand name" onChange={(event) => setName(event.target.value)} />
            <button className="btn" type="submit">
              Create the brand
            </button>
          </form>
        ) : (
          <Link className="btn" href={next.href}>
            {next.action}
          </Link>
        )}
        <ErrorLine message={error} />
      </section>
      <div className="stats">
        <article className="card stat">
          <span className="muted">Waiting for approval</span>
          <b>{waiting.length}</b>
        </article>
        <article className="card stat">
          <span className="muted">Published</span>
          <b>{live.length}</b>
        </article>
        <article className="card stat">
          <span className="muted">Needs attention</span>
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
          <h2 style={{ fontFamily: "var(--serif)", marginTop: 0 }}>Approvals</h2>
          <div className="list">
            {waiting.slice(0, 5).map((item) => (
              <article key={item.id} className="item">
                <strong>{item.kind === "POST" ? "Post" : item.kind === "REPLY" ? "Reply" : "Plan"}</strong>
                <div>{item.post?.title || item.post?.body || item.message?.body || item.note}</div>
              </article>
            ))}
            {waiting.length === 0 && <p className="muted">Nothing is waiting on you.</p>}
          </div>
        </section>
        <section className="card pad">
          <div className="kicker">Schedule</div>
          <h2 style={{ fontFamily: "var(--serif)", marginTop: 0 }}>Recent posts</h2>
          {posts.length === 0 ? (
            <EmptyState title="No posts yet" body="Write your first post. Scoop will suggest a time, and it stays a draft until you approve it." mascot="scoop" action={<Link className="btn" href="/desk/compose">Write your first post</Link>} />
          ) : (
            <div className="list">
              {posts.slice(0, 6).map((post) => (
                <article key={post.id} className="item">
                  <strong>{post.title || post.body.slice(0, 60)}</strong>
                  <div className="muted">{statusLabel[post.status] ?? post.status}</div>
                  {post.targets?.filter((target) => target.lastError).map((target) => (
                    <ErrorLine key={target.id} message={`${target.lastError} ${target.suggestedFix}`.trim()} />
                  ))}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
