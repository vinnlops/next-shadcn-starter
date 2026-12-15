"use client";

import { routes } from "@/core/routes";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/shared/shadcn/components/ui/button";
import { Stack } from "@/shared/components/Layout";
import { Typography } from "@/shared/components/ui/Typography";

async function fetchHealth(signal: AbortSignal) {
  const response = await fetch(routes.apiHealth(), { signal });
  if (!response.ok) throw new Error("Falha ao consultar o status.");

  return response.json() as Promise<{ status: "ok" }>;
}

export function HealthCheck() {
  const { status, isFetching, refetch } = useQuery({
    queryKey: ["health"],
    queryFn: ({ signal }) => fetchHealth(signal),
  });

  const labels = {
    pending: "Aguardando consulta",
    error: "Falha na consulta",
    success: "API disponível",
  };

  return (
    <Stack className="items-start gap-3">
      <Typography variant="muted" role="status">
        {isFetching ? "Consultando…" : labels[status]}
      </Typography>
      <Button variant="outline" disabled={isFetching} onClick={() => void refetch()}>
        Consultar novamente
      </Button>
    </Stack>
  );
}
