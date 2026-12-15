/** @generated Managed by Starter Toolkit. Do not edit manually. */
import "server-only";
import type { SessionUser } from "./policy";
export { defaultRoles as getRoles } from "./policy";
export async function resolveSession(): Promise<SessionUser | null> {
  throw Error(
    "Configure getSession em src/core/auth/session.ts ou instale o módulo session.",
  );
}
