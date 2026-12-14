import Link from "next/link";
import { Section } from "@/shared/components/Layout";
import { Typography } from "@/shared/components/ui/Typography";
import { buttonVariants } from "@/shared/shadcn/components/ui/button-variants";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/shadcn/components/ui/card";

export const metadata = { title: "Exemplos | Next Shadcn Starter" };

export default function ExamplesPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <Section>
        <Typography variant="h1">Exemplos</Typography>
        <Card>
          <CardHeader>
            <CardTitle>Kit de componentes</CardTitle>
          </CardHeader>
          <CardContent>
            <Typography>Os componentes compartilhados usam os tokens do tema ativo.</Typography>
          </CardContent>
        </Card>
        <Link className={buttonVariants({ variant: "outline", className: "self-start" })} href="/">
          Voltar ao início
        </Link>
      </Section>
    </main>
  );
}
