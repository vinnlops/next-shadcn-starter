"use client";
import { toast } from "@/shared/lib/toast";
import { useToastManager } from "@/shared/shadcn/components/ui/toast";
export function useToast() {
  const { toasts } = useToastManager();
  return { ...toast, toasts };
}
