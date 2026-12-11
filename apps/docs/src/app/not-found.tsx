import Link from "next/link";

export default function NotFound() {
  return (
    <main className="not-found">
      <h1>That page is not in the docs.</h1>
      <p>The guide, the API reference, and the agent pages are linked from the home page.</p>
      <Link className="btn" href="/">
        Back to the overview
      </Link>
    </main>
  );
}
