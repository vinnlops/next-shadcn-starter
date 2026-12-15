"use client";

import { Button } from "@/shared/shadcn/components/ui/button";
import { toast } from "@/shared/shadcn/components/ui/toast";

export function ToastExample() {
  return (
    <Button
      variant="outline"
      onClick={() =>
        toast.add({
          type: "success",
          title: "Notificação de teste",
          description: "O toast está disponível em todas as páginas.",
        })
      }
    >
      Testar toast
    </Button>
  );
}
