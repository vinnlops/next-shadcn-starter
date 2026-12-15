import type { ComponentProps, ReactNode } from "react";
import { cn } from "cn";

type PageLayoutProps = ComponentProps<"main"> & {
  navbar?: ReactNode;
  sticky?: boolean;
};

export function PageLayout({
  children,
  className,
  navbar,
  sticky = true,
  ...props
}: PageLayoutProps) {
  return (
    <main
      data-slot="page-layout"
      className={cn("mx-auto w-full min-w-0 max-w-5xl px-4", className)}
      {...props}
    >
      {navbar && (
        <div
          data-slot="page-navbar"
          className={cn("border-b bg-background py-3", sticky && "sticky top-0 z-30")}
        >
          {navbar}
        </div>
      )}
      {children}
    </main>
  );
}
