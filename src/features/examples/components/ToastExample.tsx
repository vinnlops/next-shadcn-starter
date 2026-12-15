"use client";
import { useToast } from "@/shared/hooks/use-toast";
import { Button } from "@/shared/shadcn/components/ui/button";
export function ToastExample() {
  const { success } = useToast();
  return (
    <Button
      variant="outline"
      onClick={() =>
        success("Notificação de teste", { description: "O toast está disponível em todas as páginas." })
      }
    >
      Testar toast
    </Button>
  );
}
