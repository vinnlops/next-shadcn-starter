import { Suspense } from "react";
import { routes } from "@/core/routes";
import { HookExamples } from "@/features/examples/components/HookExamples";
import Link from "next/link";
import { AnimatedDialog } from "@/features/examples/components/AnimatedDialog";
import { Counter } from "@/features/examples/components/Counter";
import { HealthCheck } from "@/features/examples/components/HealthCheck";
import { ToastExample } from "@/features/examples/components/ToastExample";
import { Center, Grid, Row } from "@/shared/components/Layout";
import { PageLayout } from "@/shared/components/PageLayout";
import { PageHeader } from "@/shared/components/PageHeader";
import { buttonVariants } from "@/shared/shadcn/components/ui/button-variants";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/shadcn/components/ui/card";

export default function ExamplesScreen() {
  return (
    <PageLayout className="pb-16">
      <PageHeader
        title="Exemplos"
        description="Teste a consulta à API, o estado local e o diálogo animado."
      />
      <Grid className="lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle role="heading" aria-level={2}>
              TanStack Query
            </CardTitle>
            <CardDescription>Consulte a disponibilidade da API.</CardDescription>
          </CardHeader>
          <CardContent className="mt-auto">
            <HealthCheck />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle role="heading" aria-level={2}>
              Zustand
            </CardTitle>
            <CardDescription>Altere a contagem nesta tela.</CardDescription>
          </CardHeader>
          <CardContent className="mt-auto">
            <Counter initialCount={0} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle role="heading" aria-level={2}>
              Animate UI
            </CardTitle>
            <CardDescription>Teste o diálogo e a notificação.</CardDescription>
          </CardHeader>
          <CardContent className="mt-auto">
            <Row>
              <AnimatedDialog />
              <ToastExample />
            </Row>
          </CardContent>
        </Card>
      </Grid>
      <Card className="mt-6">
        <CardHeader>
          <CardTitle role="heading" aria-level={2}>
            Aparência, valores e navegação
          </CardTitle>
          <CardDescription>
            Experimente a paleta, altere o raio dos componentes e acompanhe a URL.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={null}>
            <HookExamples />
          </Suspense>
        </CardContent>
      </Card>
      <Center className="mt-6">
        <Link
          transitionTypes={["nav-back"]}
          className={buttonVariants({ variant: "outline" })}
          href={routes.home()}
        >
          Voltar ao início
        </Link>
      </Center>
    </PageLayout>
  );
}
