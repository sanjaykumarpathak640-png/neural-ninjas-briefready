import type { Metadata } from "next";
import "@fontsource/fira-sans/400.css";
import "@fontsource/fira-sans/500.css";
import "@fontsource/fira-sans/600.css";
import "@fontsource/bitter/600.css";
import "@fontsource/bitter/700.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "BriefReady: see what a client request leaves open",
  description: "Paste a client’s message. See what is agreed, what is vague and what nobody has decided, before any work begins.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
