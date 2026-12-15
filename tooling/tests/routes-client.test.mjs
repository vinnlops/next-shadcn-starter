import { it, expect } from "vitest";
import { build, matches, withQuery } from "../../src/core/routes/build";
it("codifica parâmetros, listas, caminhos opcionais e query", () => {
  expect(build("/a/[id]", { id: "a/b" }, { q: "a b" })).toBe("/a/a%2Fb?q=a+b");
  expect(build("/a/[[...slug]]")).toBe("/a");
  expect(build("/a/[...slug]", { slug: ["b", "c"] })).toBe("/a/b/c");
  expect(withQuery("/", { tag: ["a", "b"], q: null }, "q=x")).toBe("/?tag=a&tag=b");
  expect(matches("/a/[[...slug]]", "/a")).toBe(true);
  expect(matches("/a/[...slug]", "/a")).toBe(false);
  for (const v of ["", ".", "..", undefined]) expect(() => build("/a/[id]", { id: v })).toThrow();
});
