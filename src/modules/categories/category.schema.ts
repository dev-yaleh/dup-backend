import { z } from "zod";

export const categorySchema = z.object({
  name: z.string().min(2, "Nome da categoria é obrigatório."),
  slug: z.string().optional(),
});