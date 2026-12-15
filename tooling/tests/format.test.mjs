import { expect, it } from "vitest";
import { createFormat } from "../../src/core/format/format";
it("respeita idioma e fuso e permite personalização", () => {
  const f = createFormat("pt-BR", "America/Sao_Paulo");
  expect(f.date("2026-12-16T01:00:00Z")).toBe("15/12/2026");
  expect(f.percent(0.25)).toBe("25%");
  expect(f.currency(1000, "USD", { locale: "en-US" })).toBe("$1,000.00");
  expect(f.relativeTime(-2, "day")).toBe("há 2 dias");
});
