import { publicEnv } from "@/core/config/public-env";
import { PageHeader } from "@/shared/components/PageHeader";

export function HomeHero() {
  return (
    <PageHeader
      title={publicEnv.appName}
      description="Starter para projetos com Next.js, Tailwind CSS e shadcn/ui."
    />
  );
}
