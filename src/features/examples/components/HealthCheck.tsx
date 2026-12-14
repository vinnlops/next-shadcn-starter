"use client";

import { useQuery } from "@tanstack/react-query";
import { Button } from "@/shared/shadcn/components/ui/button";
import { Row } from "@/shared/components/Layout";

async function fetchHealth(signal: AbortSignal) {
  const response = await fetch("/api/health", { signal });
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
    <Row>
      <span role="status">{isFetching ? "Consultando…" : labels[status]}</span>
      <Button variant="outline" disabled={isFetching} onClick={() => void refetch()}>
        Consultar novamente
      </Button>
    </Row>
  );
}
