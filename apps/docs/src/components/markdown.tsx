import Link from "next/link";
import type { ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { CodeBlock } from "./code-block";
import { slugify } from "@/lib/slug";

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map((item) => textOf(item)).join("");
  if (node && typeof node === "object" && "props" in node) {
    const props = node.props as { children?: ReactNode };
    return textOf(props.children);
  }
  return "";
}

export function Markdown({ source }: { source: string }) {
  const seen = new Map<string, number>();
  return (
    <div className="prose">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h2: ({ children }) => <h2 id={slugify(textOf(children), seen)}>{children}</h2>,
          h3: ({ children }) => <h3 id={slugify(textOf(children), seen)}>{children}</h3>,
          a: ({ href, children }) => {
            if (!href) return <span>{children}</span>;
            if (href.startsWith("http")) {
              return (
                <a href={href} target="_blank" rel="noreferrer">
                  {children}
                </a>
              );
            }
            if (href.startsWith("#")) return <a href={href}>{children}</a>;
            return <Link href={href}>{children}</Link>;
          },
          img: ({ src, alt }) => {
            const url = typeof src === "string" && src.startsWith("/") ? `${base}${src}` : typeof src === "string" ? src : "";
            return <img src={url} alt={alt ?? ""} />;
          },
          blockquote: ({ children }) => {
            const label = textOf(children).trim().slice(0, 12).toLowerCase();
            const tone = label.startsWith("warning") ? "warning" : label.startsWith("tip") ? "tip" : label.startsWith("security") ? "security" : "note";
            return <blockquote className={`callout ${tone}`}>{children}</blockquote>;
          },
          pre: ({ children }) => {
            const child = children as { props?: { className?: string; children?: ReactNode } };
            const className = child?.props?.className ?? "";
            const language = /language-([\w-]+)/.exec(className)?.[1] ?? "";
            const code = textOf(child?.props?.children).replace(/\n$/, "");
            return <CodeBlock code={code} language={language} />;
          },
        }}
      >
        {source}
      </ReactMarkdown>
    </div>
  );
}
