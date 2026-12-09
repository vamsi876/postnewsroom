"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { nextBestSlot, providers, providerLength, scoreVoice, type ProviderId } from "@postnewsroom/shared/client";
import { api, ApiError } from "@/lib/api";
import { browserTimeZone, toDateTimeLocal } from "@/lib/copy";
import { useDesk } from "@/components/shell";
import { EmptyState, ErrorLine, PageHead } from "@/components/ui";

export default function ComposePage() {
  const { brandId, brands, accounts } = useDesk();
  const brand = brands.find((item) => item.id === brandId);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [when, setWhen] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [variants, setVariants] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [code, setCode] = useState("");

  useEffect(() => {
    if (when || !brand) return;
    const slot = nextBestSlot(brand.bestHours ?? [9, 15], brand.timezone || browserTimeZone());
    setWhen(toDateTimeLocal(slot));
  }, [brand, when]);

  const selected = accounts.filter((account) => picked.includes(account.id));
  const voice = useMemo(
    () => ({
      tone: brand?.voice?.tone ?? "",
      principles: brand?.voice?.principles ?? [],
      avoid: brand?.voice?.avoid ?? [],
      exemplars: brand?.voice?.exemplars ?? [],
      avgLength: brand?.voice?.avgLength ?? 0,
      learnedSummary: brand?.voice?.learnedSummary ?? "",
    }),
    [brand],
  );
  const score = body ? scoreVoice(body, voice) : null;

  async function save(submit: boolean) {
    setError("");
    setCode("");
    setMessage("");
    try {
      const post = await api<{ id: string }>("/v1/posts", {
        method: "POST",
        body: JSON.stringify({
          brandId,
          title,
          body,
          accountIds: picked,
          scheduledAt: when ? new Date(when).toISOString() : null,
          variants: Object.entries(variants)
            .filter(([, text]) => text.trim())
            .map(([provider, text]) => ({ provider, body: text })),
        }),
      });
      if (submit) await api(`/v1/posts/${post.id}/submit`, { method: "POST" });
      setMessage(submit ? "Submitted for approval. Edit the text and this approval no longer counts." : "Draft saved.");
      setBody("");
      setTitle("");
    } catch (reason) {
      if (reason instanceof ApiError) {
        setError(reason.message);
        setCode(reason.code);
      } else setError("The post was not saved.");
    }
  }

  if (!accounts.length) {
    return (
      <div>
        <PageHead kicker="Compose" title="Write" />
          <EmptyState
            title="Connect an account first"
            body="Beacon needs a network before a post can go anywhere. A practice account stays on this server."
            mascot="beacon"
            action={<Link className="btn" href="/desk/accounts">Connect an account</Link>}
          />
      </div>
    );
  }

  return (
    <div>
      <PageHead kicker="Compose" title="Write" />
      <p className="muted">One post, with a shorter version per network if you need it. The publish time is the next open hour for this brand.</p>
      <div className="compose">
        <div>
          <label className="field">
            <span>Title</span>
            <input value={title} onChange={(event) => setTitle(event.target.value)} />
          </label>
          <label className="field">
            <span>Body</span>
            <textarea value={body} onChange={(event) => setBody(event.target.value)} />
          </label>
          <label className="field">
            <span>Publish time</span>
            <input type="datetime-local" value={when} onChange={(event) => setWhen(event.target.value)} />
          </label>
          <div className="list">
            {accounts.map((account) => (
              <label key={account.id} className="item">
                <input
                  type="checkbox"
                  checked={picked.includes(account.id)}
                  onChange={(event) =>
                    setPicked((current) =>
                      event.target.checked ? [...current, account.id] : current.filter((id) => id !== account.id),
                    )
                  }
                />{" "}
                {account.provider} · @{account.handle} {account.isDemo ? "· demo" : ""}
              </label>
            ))}
          </div>
          {score && (
            <p>
              Voice score <strong>{score.score}</strong>. {score.notes.join(" ")}
            </p>
          )}
          <ErrorLine message={error} code={code} />
          {message && <p>{message}</p>}
          <div className="row">
            <button className="btn ghost" onClick={() => void save(false)}>
              Save draft
            </button>
            <button className="btn" onClick={() => void save(true)} disabled={!body.trim()}>
              Submit for approval
            </button>
          </div>
        </div>
        <div className="list">
          {selected.map((account) => {
            const spec = providers.find((item) => item.id === account.provider);
            const text = variants[account.provider] || body;
            const length = spec ? providerLength(text, account.provider as ProviderId) : text.length;
            const over = spec ? length > spec.limit : false;
            return (
              <article key={account.id} className="phone">
                <header>
                  <span>{spec?.label ?? account.provider}</span>
                  <span className={over ? "error" : ""}>
                    {length}/{spec?.limit ?? "—"}
                  </span>
                </header>
                <textarea
                  value={variants[account.provider] ?? ""}
                  placeholder={body || "Optional shorter version for this network"}
                  onChange={(event) => setVariants((current) => ({ ...current, [account.provider]: event.target.value }))}
                />
                <p>{text || "The preview uses the shared body until you write a cut."}</p>
              </article>
            );
          })}
          {selected.length === 0 && <p className="muted">Choose the accounts this post should use.</p>}
        </div>
      </div>
    </div>
  );
}
