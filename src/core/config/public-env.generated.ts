/** @generated Managed by Starter Toolkit. Do not edit manually. */
import { z } from "zod";
const schema = z.object({
  appName: z.string().trim().min(1).default("Next Shadcn Starter"),
  defaultLanguage: z.string().trim().min(1).default("pt-BR"),
  defaultTimezone: z.string().trim().min(1).default("America/Sao_Paulo"),
  autoDetectLocale: z.stringbool().default(true),
});
export const publicEnv = schema.parse({
  appName: process.env.NEXT_PUBLIC_APP_NAME,
  defaultLanguage: process.env.NEXT_PUBLIC_DEFAULT_LANGUAGE,
  defaultTimezone: process.env.NEXT_PUBLIC_DEFAULT_TIMEZONE,
  autoDetectLocale: process.env.NEXT_PUBLIC_AUTO_DETECT_LOCALE,
});
