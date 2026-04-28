import { z } from "zod";

export const createOrderSchema = z.object({
  items: z
    .array(z.object({ menuItemId: z.string(), quantity: z.number().int().positive() }))
    .min(1),
  notes: z.string().optional(),
});

export const updateStatusSchema = z.object({
  status: z.enum(["pending", "ready", "picked_up"]),
});

export type CreateOrder = z.infer<typeof createOrderSchema>;
export type UpdateStatus = z.infer<typeof updateStatusSchema>;
