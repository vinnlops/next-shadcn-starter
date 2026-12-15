"use client";

import { useState } from "react";
import { useStore } from "zustand";
import { Row, Stack } from "@/shared/components/Layout";
import { Typography } from "@/shared/components/ui/Typography";
import { Button } from "@/shared/shadcn/components/ui/button";
import { createCounterStore } from "../stores/counter-store";

export function Counter({ initialCount }: { initialCount: number }) {
  const [store] = useState(() => createCounterStore(initialCount));
  const count = useStore(store, (state) => state.count);
  const { increment, reset } = store.getState();

  return (
    <Stack className="items-start gap-3">
      <Typography variant="muted" role="status">
        Contagem: {count}
      </Typography>
      <Row>
        <Button onClick={increment}>Incrementar</Button>
        <Button variant="outline" onClick={reset}>
          Reiniciar
        </Button>
      </Row>
    </Stack>
  );
}
