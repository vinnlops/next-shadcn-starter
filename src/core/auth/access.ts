import "server-only";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { authorize, type Access } from "./policy";
import { destinations, getRoles, getSession } from "./session";

async function check(access: Access) {
  await connection();
  return authorize(access, getSession, getRoles);
}
export async function requirePage(access: Access, path: string) {
  const status = await check(access);
  if (status === 200) return;
  const target =
    status === 401
      ? destinations.login
      : access === "guest"
        ? destinations.authenticated
        : destinations.denied;
  if (!target || target === path) notFound();
  redirect(target);
}

export function protectedGet<T extends unknown[]>(
  access: Access,
  handler: (...args: T) => Response | Promise<Response>,
) {
  return async (...args: T) => {
    const status = await check(access);
    if (status !== 200)
      return new Response(null, {
        status,
        headers: { "Cache-Control": "private, no-store" },
      });
    const result = await handler(...args);
    const headers = new Headers(result.headers);
    headers.set("Cache-Control", "private, no-store");
    return new Response(result.body, {
      status: result.status,
      statusText: result.statusText,
      headers,
    });
  };
}
