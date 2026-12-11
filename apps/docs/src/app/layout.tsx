import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "@fontsource/outfit/700.css";
import "@fontsource/roboto/400.css";
import "@fontsource/roboto/500.css";
import "@fontsource/roboto-mono/400.css";
import "@fontsource/roboto-mono/500.css";
import "./globals.css";

const description = "Developer docs for PostNewsroom, the open-source, AI-agent-first social media manager.";

export const metadata: Metadata = {
  title: { default: "PostNewsroom docs", template: "%s · PostNewsroom docs" },
  description,
  icons: { icon: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/favicon.svg` },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem('nr.theme');if(t==='dark'||t==='light')document.documentElement.dataset.theme=t}catch(e){}`,
          }}
        />
      </head>
      <body className="bg-md-surface text-md-on-surface font-plain">{children}</body>
    </html>
  );
}
