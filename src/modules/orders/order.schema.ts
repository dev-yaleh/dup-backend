import { z } from "zod";

export const orderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.number().int().positive(),
        quantity: z.number().int().positive(),
      })
    )
    .min(1, "O pedido precisa de pelo menos um item."),
  shippingAddress: z.record(z.string(), z.unknown()),
  paymentMethod: z.enum(["PIX", "CARTAO_CREDITO", "CARTAO_DEBITO"]),
});