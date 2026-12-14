import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { ThemeProvider } from "@/core/providers/theme-provider";
import { ThemeSelector } from "@/shared/components/ThemeSelector";
import "./globals.css";

export const metadata: Metadata = {
  title: "Next Shadcn Starter",
  description: "Starter com Next.js e App Router.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" suppressHydrationWarning className={GeistSans.variable + " " + GeistMono.variable}>
      <body className="min-h-svh antialiased">
        <ThemeProvider>
          <header className="mx-auto flex w-full max-w-5xl justify-end px-4 py-4">
            <ThemeSelector />
          </header>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
