import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Loophalt App — security scanning on every pull request, installed straight from GitHub",
  description:
    "Install the Loophalt GitHub App and every pull request is scanned by the Loophalt engine (112 rules): a GitHub Check with line annotations plus one updatable summary comment. No Action file, no config, no YAML.",
  icons: { icon: "/loophalt-logo.png" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
