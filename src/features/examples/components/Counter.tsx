"use client";

import { useState } from "react";
import { useStore } from "zustand";
import { Row } from "@/shared/components/Layout";
import { Button } from "@/shared/shadcn/components/ui/button";
import { createCounterStore } from "../stores/counter-store";

export function Counter({ initialCount }: { initialCount: number }) {
  const [store] = useState(() => createCounterStore(initialCount));
  const count = useStore(store, (state) => state.count);
  const { increment, reset } = store.getState();

  return (
    <Row>
      <span role="status">Contagem: {count}</span>
      <Button onClick={increment}>Incrementar</Button>
      <Button variant="outline" onClick={reset}>Reiniciar</Button>
    </Row>
  );
}
