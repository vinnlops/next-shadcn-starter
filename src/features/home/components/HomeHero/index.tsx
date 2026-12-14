import Link from "next/link";
import { PageHeader } from "@/shared/components/PageHeader";
import { buttonVariants } from "@/shared/shadcn/components/ui/button-variants";

export function HomeHero() {
  return (
    <PageHeader
      title="Next Shadcn Starter"
      description="Starter para projetos com Next.js, Tailwind CSS e shadcn/ui."
      actions={
        <Link className={buttonVariants({ variant: "outline" })} href="/exemplos">
          Explorar componentes
        </Link>
      }
    />
  );
}
