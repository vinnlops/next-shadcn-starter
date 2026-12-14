import "server-only";
import { z } from "zod";

const schema = z.object({
  apiUrl: z.url({ protocol: /^https?$/ }).optional(),
  apiTimeoutMs: z.coerce.number().int().positive().default(10_000),
});

export function getServerEnv() {
  return schema.parse({
    apiUrl: process.env.API_URL,
    apiTimeoutMs: process.env.API_TIMEOUT_MS,
  });
}
