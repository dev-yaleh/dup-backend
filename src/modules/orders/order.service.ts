import mysql from "mysql2/promise";
import { pool } from "../../shared/config/database";
import { AppError } from "../../shared/middlewares/error.middleware";

export class OrderService {
  async createOrder(
    userId: number,
    items: { productId: number; quantity: number }[],
    shippingAddress: Record<string, any>,
    paymentMethod: string
  ) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      let totalAmount = 0;
      for (const item of items) {
        const [rows] = await conn.query<mysql.RowDataPacket[]>(
          `SELECT price, discount_percent, stock FROM products WHERE id = ? FOR UPDATE`,
          [item.productId]
        );
        const product = rows[0];
        if (!product || product.stock < item.quantity) {
          throw new AppError(`Estoque insuficiente para o produto ${item.productId}`, 400);
        }

        const unitPrice = Number(product.price) * (1 - Number(product.discount_percent || 0) / 100);
        totalAmount += unitPrice * Number(item.quantity);

        await conn.query(`UPDATE products SET stock = stock - ? WHERE id = ?`, [
          item.quantity,
          item.productId,
        ]);
      }

      const pixCode =
        paymentMethod === "PIX"
          ? `00020126580014BR.GOV.BCB.PIX0136dup-${Date.now()}5204000053039865802BR`
          : null;

      const [orderResult] = await conn.query<mysql.ResultSetHeader>(
        `INSERT INTO orders (user_id, total_amount, payment_method, status, shipping_address, pix_code)
         VALUES (?, ?, ?, 'AGUARDANDO_PAGAMENTO', ?, ?)`,
        [userId, totalAmount.toFixed(2), paymentMethod, JSON.stringify(shippingAddress), pixCode]
      );

      await conn.commit();
      return {
        orderId: orderResult.insertId,
        totalAmount: Number(totalAmount.toFixed(2)),
        status: "AGUARDANDO_PAGAMENTO",
        pixCode,
      };
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  async listAll() {
    const [rows] = await pool.query(`SELECT * FROM orders ORDER BY created_at DESC`);
    return rows;
  }

  async updateStatus(id: string, status: string) {
    await pool.query(`UPDATE orders SET status = ? WHERE id = ?`, [status, id]);
    return { id, status };
  }
}