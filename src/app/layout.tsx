import type { Metadata } from "next";
import "./globals.css";
import { Sidebar } from "@/components/layout/Sidebar";

export const metadata: Metadata = {
  title: "GEO Visibility Tool — AI Search Intelligence",
  description:
    "Understand whether AI search engines like ChatGPT, Gemini, Perplexity, Copilot, and Google AI Overviews can understand, trust, and recommend your brand.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="flex h-screen overflow-hidden bg-surface-950 text-slate-200 antialiased">
        <Sidebar />
        <div className="flex flex-1 flex-col overflow-hidden">
          {children}
        </div>
      </body>
    </html>
  );
}
