import { pool } from "../../shared/config/database";
import { AppError } from "../../shared/middlewares/error.middleware";
import {
  calculateDiscountedUnitPrice,
  calculateItemTotal,
} from "../../shared/utils/pricing";

export interface OrderItemInput {
  productId: number;
  variantId: number;
  quantity: number;
}

export interface CreateOrderInput {
  userId: number;
  paymentMethod: "PIX" | "CARTAO_DEBITO" | "CARTAO_CREDITO";
  shippingAddress: Record<string, unknown>;
  items: OrderItemInput[];
}

export class OrderService {
  async create(input: CreateOrderInput) {
    if (!input.items || input.items.length === 0) {
      throw new AppError("O pedido precisa ter pelo menos 1 item.", 400);
    }

    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      let totalAmountInCents = 0;
      const preparedItems: Array<{
        productId: number;
        variantId: number;
        quantity: number;
        unitPrice: number;
        lineTotal: number;
      }> = [];

      for (const item of input.items) {
        if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
          throw new AppError("Quantidade inválida para o item do pedido.", 400);
        }

        // 1. Busca o produto
        const { rows: productRows } = await client.query(
          "SELECT id, name, price, discount_percent FROM products WHERE id = $1 LIMIT 1",
          [item.productId]
        );

        const product = productRows[0];
        if (!product) {
          throw new AppError(`Produto #${item.productId} não encontrado.`, 404);
        }

        // 2. Busca e trava a variante (SKU) para evitar race condition (FOR UPDATE)
        const { rows: variantRows } = await client.query(
          "SELECT id, sku, color, size, stock FROM product_variants WHERE id = $1 AND product_id = $2 FOR UPDATE",
          [item.variantId, item.productId]
        );

        const variant = variantRows[0];
        if (!variant) {
          throw new AppError(
            `Variante (SKU) #${item.variantId} não encontrada para o produto #${item.productId}.`,
            404
          );
        }

        if (variant.stock < item.quantity) {
          throw new AppError(
            `Estoque insuficiente para ${product.name} (${variant.color} / ${variant.size}). Disponível: ${variant.stock}.`,
            409
          );
        }

        // 3. Calcula preço unitário com desconto e subtotal em centavos
        const basePrice = Number(product.price);
        const discountPercent = Number(product.discount_percent || 0);

        const unitPrice = calculateDiscountedUnitPrice(basePrice, discountPercent);
        const lineTotal = calculateItemTotal(basePrice, discountPercent, item.quantity);

        totalAmountInCents += Math.round(lineTotal * 100);

        // 4. Dá baixa atômica no estoque do SKU
        await client.query(
          "UPDATE product_variants SET stock = stock - $1 WHERE id = $2",
          [item.quantity, item.variantId]
        );

        preparedItems.push({
          productId: item.productId,
          variantId: item.variantId,
          quantity: item.quantity,
          unitPrice,
          lineTotal,
        });
      }

      const totalAmount = totalAmountInCents / 100;

      // 5. Cria o pedido
      const { rows: orderRows } = await client.query(
        `INSERT INTO orders (user_id, total, payment_method, status, shipping_address)
         VALUES ($1, $2, $3, 'AGUARDANDO_PAGAMENTO', $4)
         RETURNING id`,
        [
          input.userId,
          totalAmount,
          input.paymentMethod,
          JSON.stringify(input.shippingAddress),
        ]
      );

      const orderId = orderRows[0].id;

      // 6. Grava os itens do pedido
      for (const item of preparedItems) {
        await client.query(
          `INSERT INTO order_items (order_id, product_id, variant_id, quantity, unit_price, subtotal)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            orderId,
            item.productId,
            item.variantId,
            item.quantity,
            item.unitPrice,
            item.lineTotal,
          ]
        );
      }

      await client.query("COMMIT");

      return {
        orderId,
        totalAmount,
        status: "AGUARDANDO_PAGAMENTO",
        items: preparedItems,
      };
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }

  async listAll() {
    const { rows } = await pool.query(
      `SELECT o.*, u.name AS user_name, u.email AS user_email
       FROM orders o
       LEFT JOIN users u ON u.id = o.user_id
       ORDER BY o.created_at DESC`
    );

    return rows;
  }

  async updateStatus(orderId: string, status: string) {
    const allowedStatuses = [
      "AGUARDANDO_PAGAMENTO",
      "PAGO",
      "EM_SEPARACAO",
      "ENVIADO",
      "ENTREGUE",
      "CANCELADO",
    ];

    if (!allowedStatuses.includes(status)) {
      throw new AppError("Status de pedido inválido.", 400);
    }

    const { rowCount } = await pool.query(
      "UPDATE orders SET status = $1 WHERE id = $2",
      [status, orderId]
    );

    if (rowCount === 0) {
      throw new AppError(`Pedido #${orderId} não encontrado.`, 404);
    }

    return { id: orderId, status };
  }
}