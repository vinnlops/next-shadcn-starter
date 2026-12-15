import { QueryClient } from "@tanstack/react-query";
import { querySettings } from "./query-settings.generated";

function createQueryClient(isServer: boolean) {
  return new QueryClient({
    defaultOptions: {
      queries: {
        ...querySettings,
        gcTime: isServer ? Infinity : querySettings.gcTime,
        retry: isServer ? 0 : querySettings.retry,
      },
    },
  });
}

let browserQueryClient: QueryClient | undefined;

export function getQueryClient() {
  if (typeof window === "undefined") return createQueryClient(true);

  return (browserQueryClient ??= createQueryClient(false));
}
