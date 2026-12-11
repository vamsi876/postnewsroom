import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import matter from "gray-matter";
import { guideNav, agentNav, changelogNav, type NavItem } from "./nav";
import { tocFromMarkdown, type TocItem } from "./slug";

export type DocPage = {
  href: string;
  title: string;
  description: string;
  body: string;
  toc: TocItem[];
};

const contentRoot = join(process.cwd(), "content");

function walk(dir: string): string[] {
  const files: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) files.push(...walk(path));
    else if (name.endsWith(".md")) files.push(path);
  }
  return files;
}

function hrefFor(file: string): string {
  const rel = relative(contentRoot, file).replace(/\\/g, "/").replace(/\.md$/, "");
  if (rel === "index" || rel.endsWith("/index")) {
    const trimmed = rel.replace(/\/?index$/, "");
    return trimmed ? `/${trimmed}` : "/";
  }
  return `/${rel}`;
}

let cache: DocPage[] | undefined;

export function loadPages(): DocPage[] {
  if (cache) return cache;
  cache = walk(contentRoot).map((file) => {
    const raw = readFileSync(file, "utf8");
    const parsed = matter(raw);
    const title = typeof parsed.data.title === "string" ? parsed.data.title : "Untitled";
    const description = typeof parsed.data.description === "string" ? parsed.data.description : "";
    const body = parsed.content.trim();
    return { href: hrefFor(file), title, description, body, toc: tocFromMarkdown(body) };
  });
  return cache;
}

export function pageByHref(href: string): DocPage | undefined {
  return loadPages().find((page) => page.href === href);
}

export function expectedGuideHrefs(): string[] {
  return [...guideNav, ...agentNav, ...changelogNav].flatMap((group) => group.items.map((item) => item.href));
}

export function missingPages(items: NavItem[]): string[] {
  const have = new Set(loadPages().map((page) => page.href));
  return items.map((item) => item.href).filter((href) => !have.has(href));
}
