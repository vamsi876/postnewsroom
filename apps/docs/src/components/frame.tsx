"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import MiniSearch from "minisearch";
import type { NavGroup } from "@/lib/nav";
import type { TocItem } from "@/lib/slug";

type SearchDoc = { id: string; title: string; href: string; section: string; text: string };

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

function norm(path: string): string {
  if (path.length > 1 && path.endsWith("/")) return path.slice(0, -1);
  return path || "/";
}

export function Frame({
  section,
  nav,
  toc,
  children,
}: {
  section: "docs" | "api" | "agents" | "changelog";
  nav: NavGroup[];
  toc: TocItem[];
  children: ReactNode;
}) {
  const pathname = norm(usePathname() || "/");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [docs, setDocs] = useState<SearchDoc[]>([]);
  const [cursor, setCursor] = useState(0);

  useEffect(() => {
    const stored = localStorage.getItem("nr.theme");
    if (stored === "dark" || stored === "light") {
      document.documentElement.dataset.theme = stored;
      setTheme(stored);
    } else if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
      setTheme("dark");
    }
  }, []);

  useEffect(() => {
    void fetch(`${base}/search.json`)
      .then((response) => response.json())
      .then((rows: SearchDoc[]) => setDocs(rows))
      .catch(() => setDocs([]));
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const meta = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k";
      const slash = event.key === "/" && !(event.target instanceof HTMLInputElement) && !(event.target instanceof HTMLTextAreaElement);
      if (meta || slash) {
        event.preventDefault();
        setSearchOpen(true);
        setQuery("");
        setCursor(0);
      } else if (event.key === "Escape") {
        setSearchOpen(false);
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const engine = useMemo(() => {
    const mini = new MiniSearch<SearchDoc>({
      idField: "id",
      fields: ["title", "section", "text"],
      storeFields: ["title", "href", "section"],
      searchOptions: { boost: { title: 4, section: 2 }, prefix: true, fuzzy: 0.2 },
    });
    if (docs.length) mini.addAll(docs);
    return mini;
  }, [docs]);

  const hits = query.trim() ? engine.search(query).slice(0, 8) : docs.slice(0, 6);

  function go(href: string) {
    setSearchOpen(false);
    setOpen(false);
    router.push(href);
  }

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("nr.theme", next);
    setTheme(next);
  }

  const tabs = [
    ["docs", "Docs", "/"],
    ["api", "API reference", "/api-reference"],
    ["agents", "Agents & MCP", "/agents"],
    ["changelog", "Changelog", "/changelog"],
  ] as const;

  return (
    <div className="docs">
      <a className="skip" href="#content">
        Skip to content
      </a>
      <header className="topbar">
        <div className="top-left">
          <button type="button" className="menu" aria-label="Open navigation" onClick={() => setOpen((value) => !value)}>
            Menu
          </button>
          <Link href="/" className="brand" aria-label="PostNewsroom docs">
            <img className="logo-light" src={`${base}/brand/logo-light.svg`} alt="" />
            <img className="logo-dark" src={`${base}/brand/logo-dark.svg`} alt="" />
          </Link>
        </div>
        <nav className="tabs" aria-label="Sections">
          {tabs.map(([id, label, href]) => (
            <Link key={id} href={href} data-active={section === id ? "true" : "false"}>
              {label}
            </Link>
          ))}
        </nav>
        <div className="top-right">
          <button type="button" className="search-btn" onClick={() => setSearchOpen(true)}>
            Search <kbd>⌘K</kbd>
          </button>
          <button type="button" className="icon-btn" onClick={toggleTheme} aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}>
            {theme === "dark" ? "Light" : "Dark"}
          </button>
          <a className="icon-btn" href="https://github.com/vamsi876/postnewsroom" target="_blank" rel="noreferrer">
            GitHub
          </a>
        </div>
      </header>
      <div className="layout">
        <aside className="sidenav" data-open={open ? "true" : "false"}>
          {nav.map((group) => (
            <div key={group.title} className="nav-group">
              <p className="nav-label">{group.title}</p>
              <ul>
                {group.items.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} data-active={pathname === item.href ? "true" : "false"} onClick={() => setOpen(false)}>
                      {item.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <a className="md-link" href={`${base}/llms.txt`}>
            llms.txt
          </a>
        </aside>
        <main id="content">
          {children}
          <p className="credit">Design system built on Material Design 3. PostNewsroom is not affiliated with or endorsed by Google.</p>
        </main>
        <aside className="toc">
          <p className="nav-label">On this page</p>
          {toc.length ? (
            <ul>
              {toc.map((item) => (
                <li key={item.id} data-depth={item.depth}>
                  <a href={`#${item.id}`}>{item.text}</a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">This page is short.</p>
          )}
        </aside>
      </div>
      {searchOpen && (
        <div className="search-back" onClick={() => setSearchOpen(false)}>
          <div className="search-dialog" role="dialog" aria-modal="true" aria-label="Search the docs" onClick={(event) => event.stopPropagation()}>
            <input
              autoFocus
              placeholder="Search docs"
              aria-label="Search docs"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setCursor(0);
              }}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  setCursor((value) => Math.min(hits.length - 1, value + 1));
                } else if (event.key === "ArrowUp") {
                  event.preventDefault();
                  setCursor((value) => Math.max(0, value - 1));
                } else if (event.key === "Enter") {
                  const hit = hits[cursor];
                  if (hit) go(hit.href);
                }
              }}
            />
            <ul>
              {hits.map((hit, index) => (
                <li key={hit.id}>
                  <button type="button" data-active={index === cursor ? "true" : "false"} onMouseEnter={() => setCursor(index)} onClick={() => go(hit.href)}>
                    <span>{hit.title}</span>
                    <span className="nav-hint">{hit.section}</span>
                  </button>
                </li>
              ))}
            </ul>
            {hits.length === 0 && <p className="muted">Nothing matches that.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
