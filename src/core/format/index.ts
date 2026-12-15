"use client";
import { useMemo } from "react";
import { publicEnv } from "@/core/config/public-env";
import { useLocale } from "./locale.generated";
import { createFormat } from "./format";
export function useFormat() {
  const language = useLocale();
  return useMemo(() => createFormat(language, publicEnv.defaultTimezone), [language]);
}
