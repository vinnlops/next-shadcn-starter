/** @generated Managed by Starter Toolkit. Do not edit manually. */
import "server-only";
import { z } from "zod";
const schema = z.object({
  apiUrl: z.url({ protocol: /^https?$/ }).optional(),
  apiTimeoutMs: z.coerce.number().int().positive().default(10000),
});
export function getServerEnv() {
  return schema.parse({
    apiUrl: process.env.API_URL,
    apiTimeoutMs: process.env.API_TIMEOUT_MS,
  });
}
