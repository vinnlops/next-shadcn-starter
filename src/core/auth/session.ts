import "server-only";
import type { SessionUser } from "./policy";

// Substitua pelo adaptador do backend. Retorne null somente para visitantes confirmados.
export async function getSession(): Promise<SessionUser | null> {
  throw new Error("Configure getSession em src/core/auth/session.ts.");
}

export const destinations = {
  login: "/login",
  authenticated: "/",
  denied: null,
} as const;
