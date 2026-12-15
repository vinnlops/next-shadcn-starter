import "server-only";
import { resolveSession } from "./source.generated";
export { getRoles } from "./source.generated";

// Substitua pelo adaptador do backend. Retorne null somente para visitantes confirmados.
export async function getSession() {
  return resolveSession();
}

export const destinations = {
  login: "/login",
  authenticated: "/",
  denied: null,
} as const;
