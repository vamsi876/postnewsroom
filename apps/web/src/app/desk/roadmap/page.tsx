import Link from "next/link";

const later = [
  ["Competitor watch", "No external profiles yet. The agent refuses to invent competitor numbers."],
  ["Trend feeds", "Trend scout proposes from your pillars and says so. Live trend sources are not connected."],
  ["Link in bio", "Not in this version."],
  ["Hashtag tracker", "Not a network-wide tracker yet. Your own posts are in analytics."],
  ["Ads", "Organic only. Ads overview is later."],
  ["Instagram, Facebook, TikTok, YouTube, Pinterest, Threads, Google Business", "The adapter interface exists. Publishing those networks for real is stubbed. Demo wires still exercise the queue."],
  ["Report templates", "CSV and a one-page PDF ship now. Flexible branded templates are later."],
];

export default function RoadmapPage() {
  return (
    <div>
      <div className="topbar">
        <div>
          <p className="kicker">Roadmap</p>
          <h1 className="page-title">Later</h1>
        </div>
        <Link className="btn" href="/desk/compose">Write a post</Link>
      </div>
      <p className="muted">These are listed so the product does not pretend they work.</p>
      <div className="list">
        {later.map(([title, body]) => (
          <article key={title} className="item">
            <strong>{title}</strong>
            <p>{body}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
