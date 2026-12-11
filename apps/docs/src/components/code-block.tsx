"use client";

import { useState } from "react";

export function CodeBlock({ code, language }: { code: string; language: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="codeblock">
      <div className="codebar">
        <span>{language || "text"}</span>
        <button
          type="button"
          className="copy"
          onClick={() => {
            void navigator.clipboard.writeText(code).then(() => {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1500);
            });
          }}
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}

const tabs = [
  ["curl", "curl"],
  ["typescript", "TypeScript"],
  ["python", "Python"],
  ["cli", "CLI"],
] as const;

export function CodeTabs({ samples }: { samples: { curl: string; typescript: string; python: string; cli: string } }) {
  const [tab, setTab] = useState<(typeof tabs)[number][0]>("curl");
  const code = samples[tab];
  return (
    <div className="codetabs">
      <div className="tablist" role="tablist" aria-label="Language">
        {tabs.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} data-active={tab === id ? "true" : "false"} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>
      <CodeBlock code={code} language={tab === "typescript" ? "ts" : tab === "python" ? "python" : "bash"} />
    </div>
  );
}
