import type { Metadata } from "next";
import { Fraunces, IBM_Plex_Mono, Outfit } from "next/font/google";
import { product } from "@postnewsroom/shared/client";
import "./globals.css";

const serif = Fraunces({ subsets: ["latin"], variable: "--font-serif" });
const sans = Outfit({ subsets: ["latin"], variable: "--font-sans" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: product.name,
  description: product.tagline,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable} ${mono.variable}`}>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(localStorage.getItem('nr.theme')==='dark')document.documentElement.dataset.theme='dark'}catch(e){}`,
          }}
        />
      </head>
      <body style={{ fontFamily: "var(--font-sans), Outfit, sans-serif" }}>
        <style>{`:root{--serif:var(--font-serif),Fraunces,serif;--sans:var(--font-sans),Outfit,sans-serif;--mono:var(--font-mono),monospace}`}</style>
        {children}
      </body>
    </html>
  );
}
