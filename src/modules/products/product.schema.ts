import { z } from "zod";

export const variantInputSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  sku: z.string().min(2).max(80).optional(),
  color: z.string().min(1, "Cor obrigatória.").max(50),
  size: z.string().min(1, "Tamanho obrigatório.").max(20),
  stock: z.coerce.number().int().min(0, "Estoque não pode ser negativo."),
});

export const imageMetaItemSchema = z.object({
  color: z.string().min(1).max(50),
  isCover: z.boolean().optional().default(false),
});

export const productBodySchema = z.object({
  name: z.string().min(2, "Nome do produto é obrigatório.").max(180),
  description: z.string().optional().default(""),
  price: z.coerce.number().positive("Preço deve ser maior que zero."),
  discountPercent: z.coerce.number().int().min(0).max(100).optional().default(0),
  categoryId: z.coerce.number().int().positive().nullable().optional(),
});