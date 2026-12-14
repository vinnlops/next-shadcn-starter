import Link from "next/link";
import { publicEnv } from "@/core/config/public-env";
import { PageHeader } from "@/shared/components/PageHeader";
import { buttonVariants } from "@/shared/shadcn/components/ui/button-variants";

export function HomeHero() {
  return (
    <PageHeader
      title={publicEnv.appName}
      description="Starter para projetos com Next.js, Tailwind CSS e shadcn/ui."
      actions={
        <Link className={buttonVariants({ variant: "outline" })} href="/exemplos">
          Explorar componentes
        </Link>
      }
    />
  );
}
