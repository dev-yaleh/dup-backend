import { MercadoPagoConfig, Payment } from "mercadopago";
import mysql from "mysql2/promise";
import { pool } from "../../shared/config/database";
import { AppError } from "../../shared/middlewares/error.middleware";

const accessToken = process.env.MERCADO_PAGO_ACCESS_TOKEN?.trim() || "";
const isMockMode = !accessToken || accessToken.startsWith("TEST-xxxx");

const client = new MercadoPagoConfig({ accessToken });
const mpPayment = new Payment(client);

function generateMockPixData(orderId: number, amount: number) {
  const paymentId = `mock-pix-${orderId}-${Date.now()}`;
  const formattedAmount = amount.toFixed(2);
  const qrCode = `00020126580014BR.GOV.BCB.PIX0136dup-mock-${orderId}-${Date.now()}520400005303986540${formattedAmount.length}${formattedAmount}5802BR5909DUP STORE6006SANTOS62070503***6304MOCK`;

  // QR Code visual simples em SVG/Base64 apenas para teste no frontend
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="220" viewBox="0 0 220 220">
    <rect width="220" height="220" fill="#ffffff"/>
    <rect x="16" y="16" width="60" height="60" fill="none" stroke="#000" stroke-width="10"/>
    <rect x="36" y="36" width="20" height="20" fill="#000"/>
    <rect x="144" y="16" width="60" height="60" fill="none" stroke="#000" stroke-width="10"/>
    <rect x="164" y="36" width="20" height="20" fill="#000"/>
    <rect x="16" y="144" width="60" height="60" fill="none" stroke="#000" stroke-width="10"/>
    <rect x="36" y="164" width="20" height="20" fill="#000"/>
    <rect x="96" y="96" width="28" height="28" fill="#D90429"/>
    <text x="110" y="210" font-family="monospace" font-size="11" text-anchor="middle" fill="#555">PIX MOCK #${orderId}</text>
  </svg>`;
  const qrCodeBase64 = Buffer.from(svg).toString("base64");

  return { paymentId, qrCode, qrCodeBase64 };
}

export class PaymentService {
  /**
   * Cria uma cobrança Pix (real via Mercado Pago ou simulada se não houver token)
   */
  async createPixPayment(orderId: number, payerEmail: string) {
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT id, total, status FROM orders WHERE id = ? LIMIT 1`,
      [orderId]
    );

    if (rows.length === 0) {
      throw new AppError("Pedido não encontrado.", 404);
    }

    const order = rows[0];
    if (order.status !== "AGUARDANDO_PAGAMENTO") {
      throw new AppError("Este pedido não está aguardando pagamento.", 400);
    }

    const expirationMinutes = Number(process.env.PIX_EXPIRATION_MINUTES || 30);
    const expiresAt = new Date(Date.now() + expirationMinutes * 60 * 1000);

    let paymentId: string;
    let qrCode: string | null;
    let qrCodeBase64: string | null;

    if (isMockMode) {
      const mock = generateMockPixData(Number(order.id), Number(order.total));
      paymentId = mock.paymentId;
      qrCode = mock.qrCode;
      qrCodeBase64 = mock.qrCodeBase64;
    } else {
      const response = await mpPayment.create({
        body: {
          transaction_amount: Number(order.total),
          description: `Pedido #${order.id} - D'Up Store`,
          payment_method_id: "pix",
          date_of_expiration: expiresAt.toISOString(),
          notification_url: process.env.PAYMENT_WEBHOOK_URL,
          external_reference: String(order.id),
          payer: {
            email: payerEmail,
          },
        },
      });

      paymentId = String(response.id);
      qrCode = response.point_of_interaction?.transaction_data?.qr_code || null;
      qrCodeBase64 =
        response.point_of_interaction?.transaction_data?.qr_code_base64 || null;
    }

    await pool.query(
      `UPDATE orders
       SET payment_id = ?, payment_method = 'PIX', pix_qr_code = ?, pix_qr_code_base64 = ?, pix_expires_at = ?
       WHERE id = ?`,
      [paymentId, qrCode, qrCodeBase64, expiresAt, order.id]
    );

    return {
      orderId: order.id,
      paymentId,
      qrCode,
      qrCodeBase64,
      expiresAt,
      mock: isMockMode,
    };
  }

  /**
   * Processa o Webhook do Mercado Pago consultando o status real na API
   */
  async handleWebhook(paymentId: string) {
    if (isMockMode) {
      // No modo simulado, ignora consultas externas à API do Mercado Pago
      return;
    }

    const payment = await mpPayment.get({ id: paymentId });
    const orderId = Number(payment.external_reference);
    const status = payment.status;

    if (!orderId) return;

    if (status === "approved") {
      await pool.query(
        `UPDATE orders
         SET status = 'PAGO'
         WHERE id = ? AND status = 'AGUARDANDO_PAGAMENTO'`,
        [orderId]
      );
    } else if (status === "cancelled" || status === "rejected") {
      await this.cancelOrderAndRestoreStock(orderId);
    }
  }

  /**
   * Cancela pedido e devolve os itens ao estoque em uma transação atômica
   */
  async cancelOrderAndRestoreStock(orderId: number) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [orders] = await conn.query<mysql.RowDataPacket[]>(
        `SELECT id, status FROM orders WHERE id = ? FOR UPDATE`,
        [orderId]
      );

      if (orders.length === 0 || orders[0].status !== "AGUARDANDO_PAGAMENTO") {
        await conn.rollback();
        return false;
      }

      const [items] = await conn.query<mysql.RowDataPacket[]>(
        `SELECT product_id, quantity FROM order_items WHERE order_id = ?`,
        [orderId]
      );

      for (const item of items) {
        await conn.query(
          `UPDATE products SET stock = stock + ? WHERE id = ?`,
          [item.quantity, item.product_id]
        );
      }

      await conn.query(
        `UPDATE orders SET status = 'CANCELADO' WHERE id = ?`,
        [orderId]
      );

      await conn.commit();
      return true;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  /**
   * Job de expiração: busca pedidos Pix vencidos e devolve o estoque
   */
  async expireOverduePixOrders(): Promise<number> {
    const [expired] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT id FROM orders
       WHERE status = 'AGUARDANDO_PAGAMENTO'
         AND payment_method = 'PIX'
         AND pix_expires_at IS NOT NULL
         AND pix_expires_at < NOW()`
    );

    let canceledCount = 0;
    for (const order of expired) {
      const canceled = await this.cancelOrderAndRestoreStock(Number(order.id));
      if (canceled) canceledCount++;
    }

    return canceledCount;
  }
}