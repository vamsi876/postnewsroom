"use client";

import { useMemo, useState } from "react";
import { providers, providerLength, scoreVoice, type ProviderId } from "@postnewsroom/shared/client";
import { api } from "@/lib/api";
import { useDesk } from "@/components/shell";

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
      setMessage(submit ? "In the copy queue. The hash is bound to this text." : "Saved as a draft.");
      setBody("");
      setTitle("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save");
    }
  }

  return (
    <div>
      <h1 className="page-title">Compose</h1>
      <p className="muted">One story, a cut for each network. Editing later cancels the approval.</p>
      <div className="compose">
        <div>
          <label className="field">
            <span>Hed</span>
            <input value={title} onChange={(event) => setTitle(event.target.value)} />
          </label>
          <label className="field">
            <span>Body</span>
            <textarea value={body} onChange={(event) => setBody(event.target.value)} />
          </label>
          <label className="field">
            <span>Slot</span>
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
              Copy desk <strong>{score.score}</strong>. {score.notes.join(" ")}
            </p>
          )}
          {error && <p className="error">{error}</p>}
          {message && <p>{message}</p>}
          <div className="row">
            <button className="btn ghost" onClick={() => void save(false)}>
              Save draft
            </button>
            <button className="btn" onClick={() => void save(true)}>
              Send to the queue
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
                  placeholder={body || "Variant, if this network needs a different cut"}
                  onChange={(event) => setVariants((current) => ({ ...current, [account.provider]: event.target.value }))}
                />
                <p>{text || "The preview uses the shared body until you write a cut."}</p>
              </article>
            );
          })}
          {selected.length === 0 && <p className="muted">Pick the wires this story should run on.</p>}
        </div>
      </div>
    </div>
  );
}
