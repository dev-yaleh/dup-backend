import { Request, Response, NextFunction } from "express";
import { OrderService } from "./order.service";
import { orderSchema } from "./order.schema";

const orderService = new OrderService();

export class OrderController {
  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const { items, shippingAddress, paymentMethod } = orderSchema.parse(req.body);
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
      const result = await orderService.updateStatus(String(req.params.id), req.body.status);
      return res.json({ message: "Status atualizado!", ...result });
    } catch (err) {
      return next(err);
    }
  }
}