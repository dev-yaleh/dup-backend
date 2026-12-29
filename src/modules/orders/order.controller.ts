import { Request, Response, NextFunction } from "express";
import { OrderService } from "./order.service";
import { orderSchema } from "./order.schema";
import { pool } from "../../shared/config/database";

const orderService = new OrderService();

export class OrderController {
  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const { items, shippingAddress, paymentMethod } = orderSchema.parse(
        req.body,
      );
      const result = await orderService.create({
        userId: req.user!.id,
        items,
        shippingAddress,
        paymentMethod,
      });
      return res.status(201).json(result);
    } catch (err) {
      return next(err);
    }
  }

  async listAll(_req: Request, res: Response, next: NextFunction) {
    try {
      const orders = await orderService.listAll();
      return res.json(orders);
    } catch (err) {
      return next(err);
    }
  }

  async updateStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await orderService.updateStatus(
        String(req.params.id),
        req.body.status,
      );
      return res.json({ message: "Status atualizado!", ...result });
    } catch (err) {
      return next(err);
    }
  }

  async listMine(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      const { rows } = await pool.query(
        `SELECT id, user_id, total_amount, payment_method, status, shipping_address, pix_code, created_at
       FROM orders
       WHERE user_id = $1
       ORDER BY created_at DESC`,
        [userId],
      );
      return res.json(rows);
    } catch (err) {
      return next(err);
    }
  }
}
