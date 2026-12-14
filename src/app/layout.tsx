import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";

export const metadata: Metadata = {
  title: "Next Shadcn Starter",
  description: "Starter com Next.js e App Router.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={GeistSans.variable + " " + GeistMono.variable}>
      <body className="min-h-svh antialiased">{children}</body>
    </html>
  );
}
