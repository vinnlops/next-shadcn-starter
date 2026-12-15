import { routes } from "@/core/routes";
import Link from "next/link";
import { ArrowRight, Terminal } from "lucide-react";
import { HomeHero } from "@/features/home/components/HomeHero";
import { Center, Row, Section, Stack } from "@/shared/components/Layout";
import { PageLayout } from "@/shared/components/PageLayout";
import { Typography } from "@/shared/components/ui/Typography";
import { buttonVariants } from "@/shared/shadcn/components/ui/button-variants";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/shared/shadcn/components/ui/card";
import { Separator } from "@/shared/shadcn/components/ui/separator";

export default function HomeScreen() {
  return (
    <PageLayout className="pb-16">
      <HomeHero />
      <Section aria-label="Primeiros passos" className="mx-auto max-w-xl">
        <Card>
          <CardHeader>
            <CardTitle role="heading" aria-level={2}>
              Personalize a página inicial
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Typography variant="code" className="block wrap-anywhere p-3">
              src/features/home/screens/home.screen.tsx
            </Typography>
          </CardContent>
          <Separator />
          <CardHeader>
            <Row>
              <Terminal aria-hidden="true" className="size-4" />
              <CardTitle role="heading" aria-level={2}>
                Simule a criação de uma página
              </CardTitle>
            </Row>
          </CardHeader>
          <CardContent>
            <Stack>
              <Typography variant="code" className="wrap-anywhere p-3">
                npm run gen:page -- --feature about --screen about --route
                /sobre --dry-run
              </Typography>
              <Typography variant="muted">
                Para criar a página, repita o comando sem{" "}
                <Typography variant="code">--dry-run</Typography>.
              </Typography>
            </Stack>
          </CardContent>
        </Card>
        {process.env.NODE_ENV === "development" && (
          <Center>
            <Link className={buttonVariants({ size: "lg" })} href={routes.exemplos()}>
              Explorar componentes{" "}
              <ArrowRight data-icon="inline-end" aria-hidden="true" />
            </Link>
          </Center>
        )}
      </Section>
    </PageLayout>
  );
}
