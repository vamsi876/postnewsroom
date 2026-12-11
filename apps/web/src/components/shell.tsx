"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import { Logo } from "@/components/logo";
import type { Account, Brand, Me } from "@/lib/types";

const links: [string, string, string][] = [
  ["Home", "The desk", "/desk"],
  ["Calendar", "The week", "/desk/calendar"],
  ["Write", "Compose", "/desk/compose"],
  ["Approvals", "Copy queue", "/desk/approvals"],
  ["Inbox", "Replies", "/desk/inbox"],
  ["Agents", "The desk", "/desk/agents"],
  ["Results", "What ran", "/desk/analytics"],
  ["Accounts", "Wires", "/desk/accounts"],
  ["Activity", "Audit", "/desk/audit"],
  ["Settings", "Masthead", "/desk/settings"],
  ["Later", "Roadmap", "/desk/roadmap"],
];

type ToastItem = { id: number; message: string; undo?: () => void };

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [workspaceId, setWorkspaceId] = useState("");
  const [brands, setBrands] = useState<Brand[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [brandId, setBrandId] = useState("");
  const [error, setError] = useState("");
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [palette, setPalette] = useState(false);
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);

  async function loadBrands() {
    const rows = await api<Brand[]>("/v1/brands");
    setBrands(rows);
    const saved = localStorage.getItem("nr.brand");
    const id = rows.find((brand) => brand.id === saved)?.id ?? rows[0]?.id ?? "";
    setBrandId(id);
    return rows;
  }

  function chosenWorkspace(memberships: Me["memberships"]): string {
    const saved = localStorage.getItem("nr.workspace");
    if (saved && memberships.some((item) => item.workspace.id === saved)) return saved;
    return memberships.find((item) => item.role === "CLIENT")?.workspace.id ?? memberships[0]?.workspace.id ?? "";
  }

  async function openDesk(nextWorkspaceId: string) {
    localStorage.setItem("nr.workspace", nextWorkspaceId);
    setWorkspaceId(nextWorkspaceId);
    const next = await api<Me>("/v1/auth/me");
    setMe(next);
    await loadBrands();
  }

  useEffect(() => {
    const theme = localStorage.getItem("nr.theme");
    if (theme === "dark") document.documentElement.dataset.theme = "dark";
    api<Me>("/v1/auth/me")
      .then((next) => openDesk(chosenWorkspace(next.memberships)))
      .catch(() => router.replace("/login"));
  }, [router]);

  useEffect(() => {
    if (!brandId) return;
    localStorage.setItem("nr.brand", brandId);
    api<Account[]>(`/v1/accounts?brandId=${brandId}`).then(setAccounts).catch((reason: Error) => setError(reason.message));
  }, [brandId]);

  function toast(message: string, undo?: () => void) {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((current) => [...current, { id, message, undo }]);
    window.setTimeout(() => setToasts((current) => current.filter((item) => item.id !== id)), 5000);
  }

  async function signOut() {
    await api("/v1/auth/logout", { method: "POST" });
    router.replace("/");
  }

  const commands = useMemo(
    () => [
      ...links.map(([label, hint, href]) => ({ label, hint, href })),
      { label: "Write a post", hint: "Compose", href: "/desk/compose" },
      { label: "Connect an account", hint: "Accounts", href: "/desk/accounts" },
      { label: "Turn on an agent", hint: "Agents", href: "/desk/agents" },
      { label: "Sign out", hint: "Leave this desk", href: "" },
    ],
    [],
  );
  const visible = commands.filter((item) => `${item.label} ${item.hint}`.toLowerCase().includes(query.toLowerCase()));

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPalette((open) => !open);
        setQuery("");
        setCursor(0);
      } else if (event.key === "Escape") setPalette(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const sick = accounts.filter((account) => account.health !== "HEALTHY");

  return (
    <div className="shell">
      <aside className="rail">
        <Logo />
        <p className="kicker" style={{ marginTop: "0.35rem" }}>
          {me?.role === "CLIENT" ? "Client" : "Editor-in-chief"}
        </p>
        <p className="muted" style={{ margin: "0.2rem 0 0.6rem" }}>
          {me?.user.name ?? "…"} · {me?.role?.toLowerCase()}
        </p>
        {(me?.memberships.length ?? 0) > 1 && (
          <label className="field">
            <span>Workspace</span>
            <select
              value={workspaceId}
              aria-label="Workspace"
              onChange={(event) => void openDesk(event.target.value)}
            >
              {me?.memberships.map((membership) => (
                <option key={membership.workspace.id} value={membership.workspace.id}>
                  {membership.workspace.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="field">
          <span>Brand</span>
          <select value={brandId} onChange={(event) => setBrandId(event.target.value)} aria-label="Brand">
            {brands.length === 0 && <option value="">No brand yet</option>}
            {brands.map((brand) => (
              <option key={brand.id} value={brand.id}>
                {brand.name}
              </option>
            ))}
          </select>
        </label>
        <nav>
          {links.map(([label, hint, href]) => (
            <Link key={href} href={href} data-active={path === href ? "true" : "false"}>
              <span>{label}</span>
              <span className="nav-hint">{hint}</span>
            </Link>
          ))}
        </nav>
        <button
          className="btn ghost small"
          style={{ marginTop: "1rem" }}
          onClick={() => {
            const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
            document.documentElement.dataset.theme = next;
            localStorage.setItem("nr.theme", next);
          }}
        >
          Dark mode
        </button>
        <button className="btn ghost small" style={{ marginTop: "0.4rem" }} onClick={() => setPalette(true)}>
          Search · ⌘K
        </button>
        <a className="btn ghost small" style={{ marginTop: "0.4rem" }} href="https://vamsi876.github.io/postnewsroom/" target="_blank" rel="noreferrer">
          Docs
        </a>
      </aside>
      <section className="main">
        <div className="topbar">
          <div className="kicker">You edit. Agents file.</div>
          <button className="btn ghost small" onClick={() => void signOut()}>
            Sign out
          </button>
        </div>
        {sick.length > 0 && (
          <div className="banner">
            <div className="agent-row">
              <img className="mascot sm" src="/mascots/beacon.svg" alt="" />
              <div>
            <strong>
              {sick.length} account{sick.length === 1 ? "" : "s"} need a reconnect.
            </strong>
            {sick.map((account) => (
              <div key={account.id}>
                {account.displayName || account.provider} on {account.provider} needs attention. {account.healthDetail}
              </div>
            ))}
            <Link href="/desk/accounts">Check connections</Link>
              </div>
            </div>
          </div>
        )}
        {error && <p className="error">{error}</p>}
        <DeskContext.Provider
          value={{
            me,
            brands,
            brandId,
            accounts,
            reloadAccounts: async () => {
              const rows = await api<Account[]>(`/v1/accounts?brandId=${brandId}`);
              setAccounts(rows);
              return rows;
            },
            reloadBrands: loadBrands,
            toast,
          }}
        >
          {children}
        </DeskContext.Provider>
      </section>
      <div className="toasts" aria-live="polite">
        {toasts.map((item) => (
          <div key={item.id} className="toast">
            <span>{item.message}</span>
            {item.undo && (
              <button
                type="button"
                onClick={() => {
                  item.undo?.();
                  setToasts((current) => current.filter((toastItem) => toastItem.id !== item.id));
                }}
              >
                Undo
              </button>
            )}
          </div>
        ))}
      </div>
      {palette && (
        <div className="palette-back" onClick={() => setPalette(false)}>
          <div
            className="palette"
            role="dialog"
            aria-label="Search the desk"
            onClick={(event) => event.stopPropagation()}
          >
            <input
              autoFocus
              placeholder="Jump to a page or action"
              value={query}
              aria-label="Search"
              onChange={(event) => {
                setQuery(event.target.value);
                setCursor(0);
              }}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  setCursor((value) => Math.min(visible.length - 1, value + 1));
                } else if (event.key === "ArrowUp") {
                  event.preventDefault();
                  setCursor((value) => Math.max(0, value - 1));
                } else if (event.key === "Enter") {
                  const choice = visible[cursor];
                  if (!choice) return;
                  setPalette(false);
                  if (!choice.href) void signOut();
                  else router.push(choice.href);
                }
              }}
            />
            {visible.map((item, index) => (
              <button
                key={`${item.label}-${item.href}`}
                className="cmd"
                type="button"
                data-active={index === cursor ? "true" : "false"}
                onMouseEnter={() => setCursor(index)}
                onClick={() => {
                  setPalette(false);
                  if (!item.href) void signOut();
                  else router.push(item.href);
                }}
              >
                <span>{item.label}</span>
                <span className="nav-hint">{item.hint}</span>
              </button>
            ))}
            {visible.length === 0 && <p className="muted pad">Nothing matches that.</p>}
          </div>
        </div>
      )}
    </div>
  );
}

type Desk = {
  me: Me | null;
  brands: Brand[];
  brandId: string;
  accounts: Account[];
  reloadAccounts: () => Promise<Account[]>;
  reloadBrands: () => Promise<Brand[]>;
  toast: (message: string, undo?: () => void) => void;
};

const DeskContext = createContext<Desk>({
  me: null,
  brands: [],
  brandId: "",
  accounts: [],
  reloadAccounts: async () => [],
  reloadBrands: async () => [],
  toast: () => undefined,
});

export function useDesk(): Desk {
  return useContext(DeskContext);
}
