"use client";

import { Bell } from "@/shared/shadcn/components/animate-ui/icons/bell";
import { Button } from "@/shared/shadcn/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/shared/shadcn/components/ui/dialog";

export function AnimatedDialog() {
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="outline" />}>
        <Bell animateOnHover aria-hidden="true" />
        Abrir diálogo
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Diálogo animado</DialogTitle>
          <DialogDescription>
            O Animate UI aplica a transição às primitivas do Base UI.
          </DialogDescription>
        </DialogHeader>
      </DialogContent>
    </Dialog>
  );
}
