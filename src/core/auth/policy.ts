export type SessionUser = { id: string; roles: string[] };
export type Access = "public" | "authenticated" | "guest" | { roles: string[] };

export function defaultRoles(user: SessionUser) {
  if (typeof user?.id !== "string" || !user.id.trim()) throw Error("Sessão inválida.");
  return user.roles;
}

export async function authorize<T extends object = SessionUser>(
  access: Access,
  session: () => Promise<T | null>,
  rolesFor?: (user: T) => string[],
) {
  if (access === "public") return 200;
  const user = await session();
  if (user === null) return access === "guest" ? 200 : 401;
  if (typeof user !== "object" || Array.isArray(user)) throw Error("Sessão inválida.");
  const roles = rolesFor ? rolesFor(user) : defaultRoles(user as SessionUser);
  if (!Array.isArray(roles) || !roles.every((role) => typeof role === "string"))
    throw Error("Cargos inválidos.");
  if (access === "authenticated") return 200;
  if (typeof access === "object" && access.roles.some((role) => roles.includes(role))) return 200;
  return 403;
}
