import Link from "next/link";
import { Logo } from "@/components/logo";

const features = [
  ["Approve the exact text", "An approval is stored against the draft hash. Edit the text and that approval no longer counts."],
  ["Published means a public link", "A post is marked live only after the network returns a permalink. A retry looks first, or it stops."],
  ["Your model, or none", "The desk runs with a built-in demo model, or OpenAI-compatible, Anthropic, xAI, or Ollama."],
  ["Accounts you connect", "Bluesky, Mastodon, X, LinkedIn, Threads, Instagram, Facebook, YouTube, TikTok, Pinterest, and Google Business. You supply the app credentials."],
  ["MCP, API, and CLI", "The same desk is a REST API, a POST /mcp server, and a postnewsroom command."],
  ["AGPL-3.0", "Self-host it. If you change it and offer it over a network, you share the source with those users."],
];

export default function HomePage() {
  return (
    <main className="hero">
      <div className="mast">
        <Logo height={44} />
        <div className="row">
          <Link href="/login" className="btn ghost">
            Sign in
          </Link>
          <Link href="/login?demo=1" className="btn">
            Open the demo desk
          </Link>
          <a className="btn ghost" href="https://vamsi876.github.io/postnewsroom/" target="_blank" rel="noreferrer">
            Developer docs
          </a>
        </div>
      </div>
      <div className="agent-row">
        <img className="mascot" src="/mascots/scoop.svg" alt="" />
        <div>
          <p className="kicker">You edit. Agents file.</p>
          <h1 className="font-brand">Your AI newsroom for social media.</h1>
        </div>
      </div>
      <p className="deck">
        The open-source, AI-agent-first alternative to Metricool. Scoop and the desk draft the week. You approve the exact text before anything is scheduled.
      </p>
      <div className="feature-grid">
        {features.map(([title, body]) => (
          <article key={title} className="card pad">
            <h2 className="font-brand" style={{ fontSize: "1.25rem", margin: "0 0 0.35rem" }}>
              {title}
            </h2>
            <p className="muted" style={{ margin: 0 }}>
              {body}
            </p>
          </article>
        ))}
      </div>
      <p className="credit">Design system built on Material Design 3. PostNewsroom is not affiliated with or endorsed by Google.</p>
    </main>
  );
}
