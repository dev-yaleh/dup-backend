import { Request, Response, NextFunction } from "express";
import { PaymentService } from "./payment.service";

const paymentService = new PaymentService();

export class PaymentController {
  // POST /api/payments/pix
  async createPix(req: Request, res: Response, next: NextFunction) {
    try {
      const { orderId, email } = req.body;
      const result = await paymentService.createPixPayment(Number(orderId), String(email));
      return res.status(201).json(result);
    } catch (err) {
      return next(err);
    }
  }

  // POST /api/payments/webhook (público — chamado pelo Mercado Pago)
  async webhook(req: Request, res: Response, next: NextFunction) {
    try {
      const paymentId = req.body?.data?.id || req.query["data.id"];
      const topic = req.body?.type || req.query.topic;

      if (paymentId && (topic === "payment" || !topic)) {
        await paymentService.handleWebhook(String(paymentId));
      }

      // Sempre responder 200 rapidamente para o gateway não ficar reenviando
      return res.status(200).json({ received: true });
    } catch (err) {
      return next(err);
    }
  }
}