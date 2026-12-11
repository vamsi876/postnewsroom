import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ApiIndex, Endpoint } from "@/components/endpoint";
import { Frame } from "@/components/frame";
import { Markdown } from "@/components/markdown";
import { loadPages, pageByHref } from "@/lib/content";
import { flatNav, navFor, sectionFor } from "@/lib/nav";
import { apiNav, loadSpec, operationById } from "@/lib/spec";
import type { TocItem } from "@/lib/slug";

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export function generateStaticParams(): { slug: string[] }[] {
  const spec = loadSpec();
  const docs = loadPages().map((page) => ({ slug: page.href === "/" ? [] : page.href.slice(1).split("/") }));
  const api = [{ slug: ["api-reference"] }, ...spec.operations.map((op) => ({ slug: ["api-reference", op.operationId] }))];
  return [...docs, ...api];
}

export async function generateMetadata({ params }: { params: Promise<{ slug?: string[] }> }): Promise<Metadata> {
  const { slug } = await params;
  const href = hrefFrom(slug);
  const page = pageByHref(href);
  if (page) return { title: page.title, description: page.description };
  if (href === "/api-reference") return { title: "API reference", description: "HTTP API generated from the OpenAPI document." };
  const op = href.startsWith("/api-reference/") ? operationById(loadSpec(), href.slice("/api-reference/".length)) : undefined;
  if (op) return { title: `${op.method.toUpperCase()} ${op.path}`, description: op.summary };
  return { title: "Docs" };
}

export default async function Page({ params }: { params: Promise<{ slug?: string[] }> }) {
  const { slug } = await params;
  const href = hrefFrom(slug);
  const spec = loadSpec();
  const referenceNav = apiNav(spec);
  const section = sectionFor(href);
  const nav = navFor(section, referenceNav);
  const neighbors = flatNav(nav);
  const index = neighbors.findIndex((item) => item.href === href);

  if (href === "/api-reference") {
    return (
      <Frame section="api" nav={nav} toc={apiIndexToc(spec.tags.map((tag) => tag.name ?? "").filter(Boolean))}>
        <ApiIndex spec={spec} />
        <Pager neighbors={neighbors} index={index} />
      </Frame>
    );
  }

  if (href.startsWith("/api-reference/")) {
    const op = operationById(spec, href.slice("/api-reference/".length));
    if (!op) notFound();
    return (
      <Frame section="api" nav={nav} toc={endpointToc}>
        <Endpoint spec={spec} op={op} />
        <MarkdownLink href={href} />
        <Pager neighbors={neighbors} index={index} />
      </Frame>
    );
  }

  const page = pageByHref(href);
  if (!page) notFound();
  return (
    <Frame section={section} nav={nav} toc={page.toc}>
      {href === "/" ? <HomeHero /> : null}
      {href !== "/" ? (
        <header className="page-head">
          <h1>{page.title}</h1>
          {page.description ? <p className="deck">{page.description}</p> : null}
        </header>
      ) : null}
      <Markdown source={page.body} />
      <MarkdownLink href={href} />
      <Pager neighbors={neighbors} index={index} />
    </Frame>
  );
}

function hrefFrom(slug: string[] | undefined): string {
  if (!slug || slug.length === 0) return "/";
  return `/${slug.join("/")}`;
}

const endpointToc: TocItem[] = [
  { id: "code-samples", text: "Code samples", depth: 2 },
  { id: "parameters", text: "Parameters", depth: 2 },
  { id: "request", text: "Request", depth: 2 },
  { id: "response", text: "Response", depth: 2 },
  { id: "errors", text: "Errors", depth: 2 },
];

function apiIndexToc(tags: string[]): TocItem[] {
  return tags.map((tag) => ({
    id: tag.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    text: tag,
    depth: 2 as const,
  }));
}

function HomeHero() {
  return (
    <header className="hero">
      <img className="hero-mascot" src={`${base}/brand/mascots/scoop.svg`} alt="" />
      <div>
        <p className="kicker">Developer docs</p>
        <h1>Your AI newsroom, documented.</h1>
        <p className="deck">
          PostNewsroom is an open-source, AI-agent-first social media manager. You approve the exact text. A post is live only when a public link comes back.
        </p>
        <div className="cards">
          <Link href="/quickstart">
            <strong>Quickstart</strong>
            <span>Docker or pnpm, then a scheduled post in about five minutes.</span>
          </Link>
          <Link href="/api-reference">
            <strong>API reference</strong>
            <span>Every route, generated from the OpenAPI document.</span>
          </Link>
          <Link href="/agents/mcp">
            <strong>Agents and MCP</strong>
            <span>Connect Cursor, Claude, or Grok to the desk.</span>
          </Link>
        </div>
      </div>
    </header>
  );
}

function MarkdownLink({ href }: { href: string }) {
  const file = href === "/" ? "/md/index.md" : `/md${href}.md`;
  return (
    <p className="md-foot">
      <a href={`${base}${file}`}>View this page as Markdown</a>
    </p>
  );
}

function Pager({ neighbors, index }: { neighbors: { title: string; href: string }[]; index: number }) {
  const prev = index > 0 ? neighbors[index - 1] : undefined;
  const next = index >= 0 && index < neighbors.length - 1 ? neighbors[index + 1] : undefined;
  if (!prev && !next) return null;
  return (
    <nav className="pager" aria-label="Pages">
      {prev ? (
        <Link href={prev.href}>
          <span>Previous</span>
          {prev.title}
        </Link>
      ) : (
        <span />
      )}
      {next ? (
        <Link href={next.href}>
          <span>Next</span>
          {next.title}
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
