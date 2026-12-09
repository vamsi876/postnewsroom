import Link from "next/link";
import { product } from "@postnewsroom/shared/client";

const rows = [
  ["Verified publishing", "Can mark a post published before it is live", "Published only after a public link is confirmed"],
  ["Approvals", "Advanced plan and above", "In the open-source edition, bound to the exact draft"],
  ["Built-in agents", "An assistant with credits", "A newsroom: editor, planner, writer, inbox, insights"],
  ["Your model", "Theirs, metered", "OpenAI-compatible, Anthropic, xAI, or Ollama"],
  ["MCP, API, CLI", "MCP on their cloud; API on paid plans", "Self-hosted, with direct media upload"],
  ["X and LinkedIn", "Paid add-ons", "Your own app credentials, no per-account tax"],
];

export default function HomePage() {
  return (
    <main className="hero">
      <div className="mast">
        <div>
          <div className="kicker">Vol. 0.1 · Self-hosted · AGPL-3.0</div>
          <div className="wordmark">
            Post<em>Newsroom</em>
          </div>
        </div>
        <div className="row">
          <Link href="/login" className="btn ghost">
            Sign in
          </Link>
          <Link href="/login?demo=1" className="btn">
            Open the demo desk
          </Link>
        </div>
      </div>
      <p className="kicker">You are the editor-in-chief</p>
      <h1>{product.tagline}</h1>
      <p className="deck">{product.pitch}</p>
      <div className="grid-2" style={{ marginTop: "1.6rem" }}>
        <article className="ticket">
          <div className="kicker">Tonight’s budget · Northwind Coffee</div>
          <h3>The Guji note, cut for four networks.</h3>
          <p>
            Writer drafted it from the brand’s own posts. Copy desk scored it 92. The slot will not send it until you approve this exact text.
          </p>
          <p className="hash">draft a1c4e91b02f7 · Bluesky · Mastodon · X · LinkedIn</p>
          <div className="row">
            <span className="pill good">Voice 92</span>
            <span className="pill warn">Waiting on you</span>
          </div>
        </article>
        <aside className="ticket">
          <div className="kicker">The desk</div>
          <p>Editor assigns the week. Planner fills the slots. Writer keeps the voice. Inbox drafts the replies. Insights says what ran. Trend scout always stops at your desk.</p>
          <p className="muted">A post is live only when the network returns a public link. A retry looks first, so it cannot double-post.</p>
        </aside>
      </div>
      <table className="compare">
        <thead>
          <tr>
            <th></th>
            <th>Metricool</th>
            <th>{product.name}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[0]}>
              <th>{row[0]}</th>
              <td>{row[1]}</td>
              <td>{row[2]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
