export type SessionUser = { id: string; roles: string[] };
export type Access = "public" | "authenticated" | "guest" | { roles: string[] };

export async function authorize(
  access: Access,
  session: () => Promise<SessionUser | null>,
) {
  if (access === "public") return 200;
  const user = await session();
  if (user === null) return access === "guest" ? 200 : 401;
  if (
    typeof user?.id !== "string" ||
    !user.id.trim() ||
    !Array.isArray(user.roles) ||
    !user.roles.every((role) => typeof role === "string")
  )
    throw Error("Sessão inválida.");
  if (access === "authenticated") return 200;
  if (
    typeof access === "object" &&
    access.roles.some((role) => user.roles.includes(role))
  )
    return 200;
  return 403;
}
