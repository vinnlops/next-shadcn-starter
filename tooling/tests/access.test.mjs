import { expect, it, vi } from "vitest";
import { protectedGet, requirePage } from "../../src/core/auth/access";
import { getSession } from "../../src/core/auth/session";
vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ connection: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (to) => {
    throw Error("redirect " + to);
  },
  notFound: () => {
    throw Error("404");
  },
}));
vi.mock("../../src/core/auth/session", () => ({
  getSession: vi.fn(),
  getRoles: (user) => user.roles,
  destinations: { login: "/login", authenticated: "/", denied: null },
}));
it("não executa GET se a sessão falhar ou não tiver o cargo", async () => {
  const handler = vi.fn(async () => Response.json({ ok: true }));
  const get = protectedGet({ roles: ["admin"] }, handler);
  getSession
    .mockRejectedValueOnce(Error("offline"))
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce({ id: "1", roles: ["editor"] });
  await expect(get()).rejects.toThrow("offline");
  expect((await get()).status).toBe(401);
  expect((await get()).status).toBe(403);
  expect(handler).not.toHaveBeenCalled();
  getSession.mockResolvedValueOnce({ id: "1", roles: ["admin"] });
  const result = await get();
  expect(await result.json()).toEqual({ ok: true });
  expect(result.headers.get("cache-control")).toContain("no-store");
});
it("redireciona páginas e evita redirecionamento para o próprio destino", async () => {
  getSession
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce({ id: "1", roles: [] });
  await expect(requirePage("authenticated", "/account")).rejects.toThrow("redirect /login");
  await expect(requirePage("authenticated", "/login")).rejects.toThrow("404");
  await expect(requirePage("guest", "/login")).rejects.toThrow("redirect /");
});
