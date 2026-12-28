import cron from "node-cron";
import { PaymentService } from "../../modules/payments/payment.service";

const paymentService = new PaymentService();

export function startPixExpirationJob() {
  // Executa a cada 1 minuto
  cron.schedule("* * * * *", async () => {
    try {
      const count = await paymentService.expireOverduePixOrders();
      if (count > 0) {
        console.log(`⏰ [Pix Expiration] ${count} pedido(s) expirado(s) e estoque devolvido.`);
      }
    } catch (err) {
      console.error("❌ [Pix Expiration] Erro ao processar expiração:", err);
    }
  });
}