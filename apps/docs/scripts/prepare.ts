import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { expectedGuideHrefs, loadPages, missingPages } from "../src/lib/content";
import { endpointMarkdown } from "../src/lib/samples";
import { apiNav, loadSpec } from "../src/lib/spec";
import { tocFromMarkdown } from "../src/lib/slug";

const root = process.cwd();
const repo = join(root, "../..");
const publicDir = join(root, "public");

const missing = missingPages(expectedGuideHrefs().map((href) => ({ title: href, href })));
if (missing.length) {
  console.error("Docs nav points at pages that do not exist:", missing.join(", "));
  process.exit(1);
}

const pages = loadPages();
const spec = loadSpec();

rmSync(join(publicDir, "md"), { recursive: true, force: true });
rmSync(join(publicDir, "brand"), { recursive: true, force: true });
mkdirSync(join(publicDir, "brand", "mascots"), { recursive: true });
cpSync(join(repo, "brand/logo/lockup-horizontal/postnewsroom-lockup.svg"), join(publicDir, "brand/logo-light.svg"));
cpSync(join(repo, "brand/logo/lockup-horizontal/postnewsroom-lockup-on-dark.svg"), join(publicDir, "brand/logo-dark.svg"));
cpSync(join(repo, "brand/logo/favicons/favicon.svg"), join(publicDir, "favicon.svg"));
for (const name of ["scoop", "slate", "quill", "echo", "ledger", "scout", "beacon"]) {
  cpSync(join(repo, `brand/mascots/svg/${name}.svg`), join(publicDir, `brand/mascots/${name}.svg`));
}

type SearchDoc = { id: string; title: string; href: string; section: string; text: string };
const search: SearchDoc[] = [];

function writeMd(href: string, markdown: string): void {
  const rel = href === "/" ? "index.md" : `${href.slice(1)}.md`;
  const file = join(publicDir, "md", rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, markdown.endsWith("\n") ? markdown : `${markdown}\n`);
}

function chunks(markdown: string, href: string, section: string, title: string): void {
  const headings = tocFromMarkdown(markdown).filter((item) => item.depth === 2);
  if (!headings.length) {
    search.push({ id: href, title, href, section, text: markdown.replace(/[#>*_`]/g, " ").slice(0, 4000) });
    return;
  }
  const parts = markdown.split(/\n(?=##\s+)/);
  headings.forEach((heading, index) => {
    const part = parts[index + (parts.length > headings.length ? 1 : 0)] ?? parts[index] ?? markdown;
    search.push({
      id: `${href}#${heading.id}`,
      title: heading.text,
      href: `${href}#${heading.id}`,
      section,
      text: part.replace(/[#>*_`]/g, " ").slice(0, 4000),
    });
  });
}

const llms: string[] = [
  "# PostNewsroom",
  "",
  "> You edit. Agents file. Nothing is published until you approve the exact text, and a post is live only when a public link comes back.",
  "",
  "This file lists Markdown copies of the developer docs. Each link is already a .md file.",
  "",
  "## Docs",
  "",
];
const full: string[] = ["# PostNewsroom docs", ""];

for (const page of pages) {
  const markdown = `# ${page.title}\n\n${page.description}\n\n${page.body}\n`;
  writeMd(page.href, markdown);
  const mdHref = page.href === "/" ? "md/index.md" : `md${page.href}.md`;
  llms.push(`- [${page.title}](${mdHref}): ${page.description}`);
  full.push(markdown, "");
  chunks(page.body, page.href, page.title, page.title);
}

llms.push("", "## API reference", "");
const apiIndex = ["# API reference", "", spec.info.description ?? "", "", ...spec.operations.map((op) => `- \`${op.method.toUpperCase()} ${op.path}\` ${op.summary}`), ""].join("\n");
writeMd("/api-reference", apiIndex);
llms.push("- [Introduction](md/api-reference.md): The OpenAPI reference generated from the API.");
full.push(apiIndex, "");
chunks(apiIndex, "/api-reference", "API reference", "API reference");

for (const op of spec.operations) {
  const markdown = endpointMarkdown(spec, op);
  writeMd(`/api-reference/${op.operationId}`, markdown);
  llms.push(`- [${op.summary}](md/api-reference/${op.operationId}.md): ${op.method.toUpperCase()} ${op.path}`);
  full.push(markdown, "");
  search.push({
    id: op.operationId,
    title: `${op.method.toUpperCase()} ${op.path}`,
    href: `/api-reference/${op.operationId}`,
    section: op.tag,
    text: `${op.summary} ${op.description}`.slice(0, 4000),
  });
}

writeFileSync(join(publicDir, "llms.txt"), `${llms.join("\n")}\n`);
writeFileSync(join(publicDir, "llms-full.txt"), full.join("\n"));
writeFileSync(join(publicDir, "search.json"), JSON.stringify(search));

if (!apiNav(spec).flatMap((group) => group.items.map((item) => item.href)).includes("/api-reference")) {
  console.error("API nav is missing the introduction.");
  process.exit(1);
}

console.log(`Prepared ${pages.length} guides, ${spec.operations.length} operations, ${search.length} search docs.`);
