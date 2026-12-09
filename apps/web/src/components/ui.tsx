import Link from "next/link";
import type { ReactNode } from "react";
import { explainError } from "@/lib/copy";

export function PageHead({ kicker, title, action }: { kicker?: string; title: string; action?: ReactNode }) {
  return (
    <div className="topbar">
      <div>
        {kicker && <p className="kicker">{kicker}</p>}
        <h1 className="page-title">{title}</h1>
      </div>
      {action}
    </div>
  );
}

export function EmptyState({
  title,
  body,
  action,
  mascot,
}: {
  title: string;
  body: string;
  action: ReactNode;
  mascot?: string;
}) {
  return (
    <section className="card empty">
      {mascot ? <img className="mascot" src={`/mascots/${mascot}.svg`} alt="" /> : null}
      <h2 className="font-brand">{title}</h2>
      <p className="muted">{body}</p>
      <div className="row">{action}</div>
    </section>
  );
}

export function ErrorLine({ message, code = "" }: { message: string; code?: string }) {
  if (!message) return null;
  const explained = explainError(message, code);
  return (
    <p className="error-line" role="alert">
      <span>{explained.sentence}</span>
      {explained.fix &&
        (explained.fix.href ? (
          <Link href={explained.fix.href}>{explained.fix.label}</Link>
        ) : (
          <button type="button" className="btn ghost small" onClick={() => window.location.reload()}>
            {explained.fix.label}
          </button>
        ))}
    </p>
  );
}
