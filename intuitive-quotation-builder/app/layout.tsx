import { Geist_Mono, Sora } from "next/font/google";
import { ReactNode } from "react";
import "./globals.css";

// Sora — geometric, refined, premium sans with great numerals
const sora = Sora({
  subsets: ["latin"],
  variable: "--font-dm-sans", // keeps existing CSS var references working
  weight: ["300", "400", "500", "600", "700", "800"],
  display: "swap",
});

// Geist Mono — clean, modern mono designed for interfaces (by Vercel)
const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-plex-mono", // keeps existing CSS var references working
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata = {
  title: "Intuitive — Quotation Builder",
  description: "Merge third-party quotations into a single formatted output",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="scroll-smooth">
      <body
        className={`${sora.variable} ${geistMono.variable} antialiased min-h-screen`}
        style={{
          backgroundColor: "var(--bg)",
          color: "var(--text)",
        }}
      >
        {children}
      </body>
    </html>
  );
}
