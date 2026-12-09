"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { statusLabel } from "@/lib/copy";
import { useDesk } from "@/components/shell";
import { PageHead } from "@/components/ui";
import type { Post } from "@/lib/types";

function startOfWeek(date: Date): Date {
  const next = new Date(date);
  const day = next.getDay();
  const delta = day === 0 ? -6 : 1 - day;
  next.setDate(next.getDate() + delta);
  next.setHours(0, 0, 0, 0);
  return next;
}

export default function CalendarPage() {
  const { brandId, toast } = useDesk();
  const [anchor, setAnchor] = useState(() => startOfWeek(new Date()));
  const [posts, setPosts] = useState<Post[]>([]);

  function load(from: Date) {
    const to = new Date(from);
    to.setDate(to.getDate() + 7);
    api<Post[]>(`/v1/posts?brandId=${brandId}&from=${from.toISOString()}&to=${to.toISOString()}`)
      .then(setPosts)
      .catch(() => setPosts([]));
  }

  useEffect(() => {
    if (brandId) load(anchor);
  }, [brandId, anchor]);

  const days = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(anchor);
    day.setDate(anchor.getDate() + index);
    return day;
  });

  return (
    <div>
      <PageHead
        kicker="The week"
        title="Calendar"
        action={<Link className="btn" href="/desk/compose">Write a post</Link>}
      />
      <div className="row" style={{ marginBottom: "0.8rem" }}>
        <button className="btn ghost small" onClick={() => setAnchor(new Date(anchor.getTime() - 7 * 86400000))}>
          Previous
        </button>
        <button className="btn ghost small" onClick={() => setAnchor(startOfWeek(new Date()))}>
          This week
        </button>
        <button className="btn ghost small" onClick={() => setAnchor(new Date(anchor.getTime() + 7 * 86400000))}>
          Next
        </button>
      </div>
      <div className="week">
        {days.map((day) => {
          const key = day.toDateString();
          const items = posts.filter((post) => post.scheduledAt && new Date(post.scheduledAt).toDateString() === key);
          return (
            <section
              key={key}
              className="day"
              onDragOver={(event) => event.preventDefault()}
              onDrop={async (event) => {
                const id = event.dataTransfer.getData("text/post-id");
                const post = posts.find((item) => item.id === id);
                if (!post) return;
                const when = new Date(day);
                const previous = post.scheduledAt ? new Date(post.scheduledAt) : new Date();
                when.setHours(previous.getHours(), previous.getMinutes(), 0, 0);
                const previousIso = previous.toISOString();
                await api(`/v1/posts/${id}`, { method: "PATCH", body: JSON.stringify({ scheduledAt: when.toISOString() }) });
                toast(`Moved to ${day.toLocaleDateString(undefined, { weekday: "long" })}.`, () => {
                  void api(`/v1/posts/${id}`, { method: "PATCH", body: JSON.stringify({ scheduledAt: previousIso }) }).then(() => load(anchor));
                });
                load(anchor);
              }}
            >
              <header>
                {day.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}
              </header>
              {items.map((post) => (
                <article
                  key={post.id}
                  className="story"
                  draggable
                  onDragStart={(event) => event.dataTransfer.setData("text/post-id", post.id)}
                >
                  <strong>{post.title || post.body.slice(0, 72)}</strong>
                  <div className="muted">{statusLabel[post.status] ?? post.status}</div>
                </article>
              ))}
            </section>
          );
        })}
      </div>
    </div>
  );
}
