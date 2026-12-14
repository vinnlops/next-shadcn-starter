import Link from "next/link";
import { AnimatedDialog } from "@/features/examples/components/AnimatedDialog";
import { Counter } from "@/features/examples/components/Counter";
import { HealthCheck } from "@/features/examples/components/HealthCheck";
import { Section } from "@/shared/components/Layout";
import { Typography } from "@/shared/components/ui/Typography";
import { buttonVariants } from "@/shared/shadcn/components/ui/button-variants";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/shadcn/components/ui/card";

export const metadata = { title: "Exemplos" };

export default function ExamplesPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <Section>
        <Typography variant="h1">Exemplos</Typography>
        <Card>
          <CardHeader>
            <CardTitle>TanStack Query</CardTitle>
          </CardHeader>
          <CardContent>
            <HealthCheck />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Zustand</CardTitle></CardHeader>
          <CardContent><Counter initialCount={0} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Animate UI</CardTitle></CardHeader>
          <CardContent><AnimatedDialog /></CardContent>
        </Card>
        <Link transitionTypes={["nav-back"]} className={buttonVariants({ variant: "outline", className: "self-start" })} href="/">
          Voltar ao início
        </Link>
      </Section>
    </main>
  );
}
