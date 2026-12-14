import { QueryClient } from "@tanstack/react-query";

function createQueryClient(isServer: boolean) {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 5 * 60 * 1000,
        gcTime: isServer ? Infinity : 30 * 60 * 1000,
        retry: isServer ? 0 : 1,
        refetchOnWindowFocus: false,
      },
    },
  });
}

let browserQueryClient: QueryClient | undefined;

export function getQueryClient() {
  if (typeof window === "undefined") return createQueryClient(true);

  return (browserQueryClient ??= createQueryClient(false));
}
