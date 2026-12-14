import type { ComponentProps } from "react";
import { cn } from "cn";

type DivProps = ComponentProps<"div">;

export function Section({ className, ...props }: ComponentProps<"section">) {
  return (
    <section
      data-slot="section"
      className={cn("flex min-w-0 flex-col gap-4", className)}
      {...props}
    />
  );
}

export function Stack({ className, ...props }: DivProps) {
  return (
    <div
      data-slot="stack"
      className={cn("flex min-w-0 flex-col gap-2", className)}
      {...props}
    />
  );
}

export function Row({ className, ...props }: DivProps) {
  return (
    <div
      data-slot="row"
      className={cn("flex min-w-0 flex-wrap items-center gap-2", className)}
      {...props}
    />
  );
}

export function Grid({ className, ...props }: DivProps) {
  return (
    <div
      data-slot="grid"
      className={cn("grid min-w-0 gap-4", className)}
      {...props}
    />
  );
}

export function Center({ className, ...props }: DivProps) {
  return (
    <div
      data-slot="center"
      className={cn("flex min-w-0 items-center justify-center", className)}
      {...props}
    />
  );
}
