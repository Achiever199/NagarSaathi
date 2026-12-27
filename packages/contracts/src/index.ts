import { z } from 'zod';

export const healthResponseSchema = z.object({
  data: z.object({ status: z.enum(['ok', 'degraded']), service: z.string(), database: z.enum(['connected', 'disconnected']), replicaSet: z.enum(['primary', 'unavailable']) })
});
export type HealthResponse = z.infer<typeof healthResponseSchema>;

export const errorResponseSchema = z.object({ error: z.object({ code: z.string(), message: z.string(), requestId: z.string() }) });
export type ErrorResponse = z.infer<typeof errorResponseSchema>;
