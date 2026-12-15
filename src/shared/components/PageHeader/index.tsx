import { Row, Stack } from "@/shared/components/Layout";
import { Typography } from "@/shared/components/ui/Typography";
import type { ReactElement, ReactNode } from "react";

type PageHeaderProps = {
  title: string;
  description?: string;
  actions?: ReactNode;
  topElement?: ReactElement;
};

export function PageHeader({ title, description, actions, topElement }: PageHeaderProps) {
  return (
    <header className="py-10 text-center md:py-14">
      <Stack className="items-center gap-4">
        {topElement}
        <Typography variant="h1" className="max-w-3xl text-balance md:text-5xl">
          {title}
        </Typography>
        {description && (
          <Typography variant="p" className="max-w-lg text-pretty text-muted-foreground">
            {description}
          </Typography>
        )}
        {actions && <Row className="justify-center">{actions}</Row>}
      </Stack>
    </header>
  );
}
