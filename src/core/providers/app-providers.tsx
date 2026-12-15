"use client";

import { AnimateUIProvider } from "@animate-ui/react/provider";
import { QueryClientProvider } from "@tanstack/react-query";
import type { PropsWithChildren } from "react";
import { LocaleSync } from "@/core/format/locale.generated";
import { getQueryClient } from "@/core/query/get-query-client";
import { ThemeProvider } from "./theme-provider";

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <ThemeProvider>
      <QueryClientProvider client={getQueryClient()}>
        <LocaleSync />
        <AnimateUIProvider reducedMotion="user">{children}</AnimateUIProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
