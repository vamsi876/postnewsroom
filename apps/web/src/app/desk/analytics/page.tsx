"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useDesk } from "@/components/shell";
import { EmptyState, PageHead } from "@/components/ui";

type Overview = {
  impressions: number;
  engagements: number;
  followerDelta: number;
  topTitle: string;
  topEngagement: number;
  median: number;
  series: { day: string; engagements: number }[];
};

export default function AnalyticsPage() {
  const { brandId } = useDesk();
  const [data, setData] = useState<Overview | null>(null);

  useEffect(() => {
    if (!brandId) return;
    api<Overview>(`/v1/analytics?brandId=${brandId}`).then(setData).catch(() => setData(null));
  }, [brandId]);

  const max = Math.max(1, ...(data?.series.map((row) => row.engagements) ?? [1]));
  const points = (data?.series ?? [])
    .map((row, index, all) => {
      const x = all.length <= 1 ? 0 : (index / (all.length - 1)) * 560;
      const y = 150 - (row.engagements / max) * 130;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <div>
      <PageHead
        kicker="What ran"
        title="Results"
        action={
          <a className="btn" href={`/backend/v1/analytics/report.csv?brandId=${brandId}`}>
            Download CSV
          </a>
        }
      />
      {!data && (
        <EmptyState title="No results yet" body="Ledger needs a published post before there is a number to explain." mascot="ledger" action={<Link className="btn" href="/desk/compose">Write a post</Link>} />
      )}
      {data && (
        <>
          <div className="stats">
            <article className="card stat"><span className="muted">Impressions</span><b>{data.impressions}</b></article>
            <article className="card stat"><span className="muted">Engagements</span><b>{data.engagements}</b></article>
            <article className="card stat"><span className="muted">Followers</span><b>{data.followerDelta >= 0 ? "+" : ""}{data.followerDelta}</b></article>
            <article className="card stat"><span className="muted">Median post</span><b>{data.median}</b></article>
          </div>
          <section className="card pad" style={{ marginTop: "0.8rem" }}>
            <div className="kicker">Engagement</div>
            <svg className="chart" viewBox="0 0 560 170" role="img" aria-label="Engagement over time">
              <polyline fill="none" stroke="currentColor" strokeWidth="2" points={points} />
            </svg>
            <p>
              Top post: <strong>{data.topTitle}</strong> ({data.topEngagement})
            </p>
            <p><a href={`/backend/v1/analytics/report.pdf?brandId=${brandId}`}>Download PDF</a></p>
          </section>
        </>
      )}
    </div>
  );
}
