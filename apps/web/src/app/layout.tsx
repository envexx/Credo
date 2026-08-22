import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

const SITE_URL = process.env.APP_BASE_URL ?? "https://credo.coresolution.digital";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Credo — Verifiable Stablecoin Settlement",
    template: "%s — Credo",
  },
  description:
    "Turn source-chain payments into Creditcoin-finalized business evidence. Invoice, payroll, reconciliation, and accounting in one non-custodial, verifiable settlement operating system.",
  applicationName: "Credo",
  authors: [{ name: "Credo" }],
  keywords: [
    "stablecoin payments", "on-chain settlement", "invoice", "payroll", "reconciliation",
    "Attestcoin", "Creditcoin", "non-custodial", "verifiable accounting", "USDC",
  ],
  openGraph: {
    type: "website",
    locale: "en_US",
    url: SITE_URL,
    siteName: "Credo",
    title: "Credo — The Settlement Operating System for Stablecoin Business Payments",
    description:
      "Invoice, payroll, reconciliation, and accounting evidence connected by verifiable cross-chain settlement through Attestcoin on Creditcoin.",
    images: [{ url: "/og.png", width: 1080, height: 1080, alt: "Credo" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Credo — Verifiable Stablecoin Settlement",
    description: "Stablecoins move money. Credo proves what the money settled.",
    images: ["/og.png"],
  },
  robots: { index: true, follow: true },
  icons: { icon: "/icon.png" },
  alternates: { canonical: "/" },
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <html lang="en"><body><a className="skip-link" href="#main-content">Skip to main content</a>{children}</body></html>;
}
