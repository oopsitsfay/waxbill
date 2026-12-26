import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { isDemoReady } from "@/lib/demo";
import Header from "@/components/Header";
import { siteUrl } from "@/lib/link";
import "./globals.css";

const inter = localFont({ src: "./fonts/inter.woff2", weight: "100 900", variable: "--inter" });
const oswald = localFont({ src: "./fonts/oswald.woff2", weight: "200 700", variable: "--oswald" });
const mono = localFont({ src: "./fonts/jetbrains-mono.woff2", weight: "100 800", variable: "--mono" });

const title = "Waxbill: an invoicing and payments app on Stellar";
const description =
  "Every invoice gets its own Stellar address and is signed by the merchant, so you know who paid for what, and an altered invoice is rejected. Live on testnet.";

export const metadata: Metadata = {
  metadataBase: siteUrl ? new URL(siteUrl) : undefined,
  title: { default: title, template: "%s | Waxbill" },
  description,
  openGraph: { type: "website", siteName: "Waxbill", title, description },
  twitter: { card: "summary_large_image", title, description },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, colorScheme: "light" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${oswald.variable} ${mono.variable}`}>
      <body>
        <p className="testnet">Testnet. The money here isn&apos;t real.</p>
        <Header demo={isDemoReady()} />
        <main>{children}</main>
      </body>
    </html>
  );
}
