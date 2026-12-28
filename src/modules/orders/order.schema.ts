import { z } from "zod";

export const orderItemSchema = z.object({
  productId: z.coerce.number().int().positive(),
  variantId: z.coerce.number().int().positive("Selecione a cor e o tamanho (variantId)."),
  quantity: z.coerce.number().int().positive().max(100),
});

export const orderSchema = z.object({
  items: z.array(orderItemSchema).min(1, "O pedido precisa ter pelo menos um item."),
  shippingAddress: z.record(z.string(), z.unknown()),
  paymentMethod: z.enum(["PIX", "CARTAO_CREDITO", "CARTAO_DEBITO"]),
});