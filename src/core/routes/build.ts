export type Segment = string | number;
export type Query = Record<string, Segment | boolean | readonly (Segment | boolean)[] | null | undefined>;
export function withQuery(path: string, updates: Query, initial = "") {
  const search = new URLSearchParams(initial);
  for (const [name, value] of Object.entries(updates)) {
    search.delete(name);
    if (value != null)
      for (const item of Array.isArray(value) ? value : [value]) search.append(name, String(item));
  }
  return path + (search.size ? "?" + search : "");
}
export function build(path: string, values: Record<string, unknown> = {}, query?: Query) {
  const parts: string[] = [];
  for (const part of path.split("/").filter(Boolean)) {
    if (!part.startsWith("[")) {
      parts.push(part);
      continue;
    }
    const key = part.replace(/[.\[\]]/g, "");
    const value = values[key];
    const many = part.includes("...");
    if (part.startsWith("[[") && (value == null || (Array.isArray(value) && !value.length))) continue;
    if (many !== Array.isArray(value) || (many && !(value as unknown[]).length))
      throw Error("Parâmetro inválido: " + key);
    for (const item of Array.isArray(value) ? value : [value]) {
      if (
        !(typeof item === "string" || (typeof item === "number" && Number.isFinite(item))) ||
        ["", ".", ".."].includes(String(item))
      )
        throw Error("Segmento inválido: " + key);
      parts.push(encodeURIComponent(String(item)));
    }
  }
  return withQuery("/" + parts.join("/"), query ?? {});
}
export function matches(pattern: string, pathname: string) {
  const actual = pathname.split("/").filter(Boolean);
  const parts = pattern.split("/").filter(Boolean);
  for (const [i, part] of parts.entries()) {
    if (part.startsWith("[[...")) return true;
    if (part.startsWith("[...")) return i < actual.length;
    if (!actual[i] || (!part.startsWith("[") && part !== actual[i])) return false;
  }
  return actual.length === parts.length;
}
