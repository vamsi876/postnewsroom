"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { product } from "@postnewsroom/shared/client";
import { api } from "@/lib/api";
import type { Account, Brand, Me } from "@/lib/types";

const links: [string, string][] = [
  ["The desk", "/desk"],
  ["Calendar", "/desk/calendar"],
  ["Compose", "/desk/compose"],
  ["Copy queue", "/desk/approvals"],
  ["Inbox", "/desk/inbox"],
  ["The desk agents", "/desk/agents"],
  ["What ran", "/desk/analytics"],
  ["Wires", "/desk/accounts"],
  ["Audit", "/desk/audit"],
  ["Masthead", "/desk/settings"],
  ["Not in this issue", "/desk/roadmap"],
];

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [brandId, setBrandId] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api<Me>("/v1/auth/me")
      .then((next) => {
        setMe(next);
        const workspace = next.memberships[0]?.workspace.id ?? "";
        if (workspace) localStorage.setItem("nr.workspace", workspace);
        return api<Brand[]>("/v1/brands");
      })
      .then((rows) => {
        setBrands(rows);
        const saved = localStorage.getItem("nr.brand");
        const id = rows.find((brand) => brand.id === saved)?.id ?? rows[0]?.id ?? "";
        setBrandId(id);
      })
      .catch(() => router.replace("/login"));
  }, [router]);

  useEffect(() => {
    if (!brandId) return;
    localStorage.setItem("nr.brand", brandId);
    api<Account[]>(`/v1/accounts?brandId=${brandId}`).then(setAccounts).catch((reason: Error) => setError(reason.message));
  }, [brandId]);

  const sick = accounts.filter((account) => account.health !== "HEALTHY");

  return (
    <div className="shell">
      <aside className="rail">
        <div className="kicker">Editor-in-chief</div>
        <div className="wordmark" style={{ fontSize: "1.35rem" }}>
          Post<em>Newsroom</em>
        </div>
        <p className="muted" style={{ margin: "0.2rem 0 0.6rem" }}>
          {me?.user.name ?? "…"} · {me?.role?.toLowerCase()}
        </p>
        <label className="field">
          <span>Brand</span>
          <select
            value={brandId}
            onChange={(event) => setBrandId(event.target.value)}
            aria-label="Brand"
          >
            {brands.map((brand) => (
              <option key={brand.id} value={brand.id}>
                {brand.name}
              </option>
            ))}
          </select>
        </label>
        <nav>
          {links.map(([label, href]) => (
            <Link key={href} href={href} data-active={path === href ? "true" : "false"}>
              {label}
            </Link>
          ))}
        </nav>
        <button
          className="btn ghost small"
          style={{ marginTop: "1rem" }}
          onClick={() => {
            const next = document.documentElement.dataset.theme === "dark" ? "" : "dark";
            document.documentElement.dataset.theme = next;
            localStorage.setItem("nr.theme", next ? "dark" : "light");
          }}
        >
          Toggle night desk
        </button>
      </aside>
      <section className="main">
        <div className="topbar">
          <div className="kicker">{product.tagline}</div>
          <button
            className="btn ghost small"
            onClick={async () => {
              await api("/v1/auth/logout", { method: "POST" });
              router.replace("/");
            }}
          >
            Close the desk
          </button>
        </div>
        {sick.length > 0 && (
          <div className="banner">
            <strong>
              {sick.length} wire{sick.length === 1 ? "" : "s"} need an editor.
            </strong>
            {sick.map((account) => (
              <div key={account.id}>
                {account.provider}: {account.healthDetail}
              </div>
            ))}
          </div>
        )}
        {error && <p className="error">{error}</p>}
        <DeskContext.Provider value={{ me, brands, brandId, accounts, reloadAccounts: async () => {
            const rows = await api<Account[]>(`/v1/accounts?brandId=${brandId}`);
            setAccounts(rows);
            return rows;
          } }}>
          {children}
        </DeskContext.Provider>
      </section>
    </div>
  );
}

type Desk = {
  me: Me | null;
  brands: Brand[];
  brandId: string;
  accounts: Account[];
  reloadAccounts: () => Promise<Account[]>;
};

const DeskContext = createContext<Desk>({
  me: null,
  brands: [],
  brandId: "",
  accounts: [],
  reloadAccounts: async () => [],
});

export function useDesk(): Desk {
  return useContext(DeskContext);
}
