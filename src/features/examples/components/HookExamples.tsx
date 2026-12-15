"use client";
import { useFormat, useTheme, useTokens, useRoutes } from "@/core/hooks";
import { Row, Stack } from "@/shared/components/Layout";
import { Typography } from "@/shared/components/ui/Typography";
import { Button } from "@/shared/shadcn/components/ui/button";

export function HookExamples() {
  const { theme, themes, setTheme, toggleMode, isReady, resolvedMode } = useTheme();
  const { radius, setToken, resetToken } = useTokens();
  const { currency, percent } = useFormat();
  const { currentRoute, getQuery, setQuery, removeQuery } = useRoutes();
  const active = getQuery("preview") === "1";
  return (
    <Stack className="gap-4">
      <Typography variant="muted">
        Preço de exemplo: {currency(1200, "BRL")} · desconto: {percent(0.15)}
      </Typography>
      <Row className="flex-wrap">
        {themes.map(({ id, label }) => (
          <Button
            key={id}
            variant={theme === id ? "default" : "outline"}
            aria-pressed={theme === id}
            onClick={() => setTheme(id)}
          >
            {label}
          </Button>
        ))}
        <Button variant="outline" onClick={toggleMode}>
          Alternar modo{isReady ? " · " + resolvedMode : ""}
        </Button>
        <Button variant="outline" onClick={() => setToken("radius", "1.25rem")}>
          Arredondar cantos
        </Button>
        <Button variant="ghost" onClick={() => resetToken("radius")}>
          Restaurar raio
        </Button>
      </Row>
      <Typography variant="muted">
        Raio atual: {radius} · rota: {currentRoute?.name}
      </Typography>
      <Row>
        <Button
          variant="outline"
          aria-pressed={active}
          onClick={() => (active ? removeQuery("preview") : setQuery({ preview: 1 }))}
        >
          {active ? "Remover preview" : "Adicionar preview à URL"}
        </Button>
      </Row>
    </Stack>
  );
}
