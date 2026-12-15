import type { Metadata } from "next";
import { Suspense } from "react";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { AppProviders } from "@/core/providers/app-providers";
import { publicEnv } from "@/core/config/public-env";
import { ThemeSelector } from "@/shared/components/ThemeSelector";
import { PageTransition } from "@/shared/shadcn/components/animate-ui/components/page-transition";
import { RegisteredServerProviders } from "./_composition/server-providers.generated";
import { RegisteredClientProviders } from "./_composition/client-providers.generated";
import "./globals.css";
import "@/core/themes/palettes.generated.css";
import "./_composition/styles.generated";

export const metadata: Metadata = {
  title: { default: publicEnv.appName, template: "%s | " + publicEnv.appName },
  description: "Starter com Next.js e App Router.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang={publicEnv.defaultLanguage} suppressHydrationWarning className={GeistSans.variable + " " + GeistMono.variable}>
      <body className="min-h-svh antialiased">
        <AppProviders>
          <header className="mx-auto flex w-full max-w-5xl justify-end px-4 py-4">
            <ThemeSelector />
          </header>
          <RegisteredServerProviders>
            <RegisteredClientProviders>
              <Suspense fallback={children}>
                <PageTransition>{children}</PageTransition>
              </Suspense>
            </RegisteredClientProviders>
          </RegisteredServerProviders>
        </AppProviders>
      </body>
    </html>
  );
}
