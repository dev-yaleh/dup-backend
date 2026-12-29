import { Router } from "express";
import { OrderController } from "./order.controller";
import { ensureAuth, ensureAdmin, ensureUser } from "../../shared/middlewares/auth.middleware";

const router = Router();
const controller = new OrderController();

router.post("/orders", ensureAuth, ensureUser, controller.create);
router.get("/admin/orders", ensureAuth, ensureAdmin, controller.listAll);
router.patch("/admin/orders/:id/status", ensureAuth, ensureAdmin, controller.updateStatus);
router.get("/orders/me", ensureAuth, ensureUser, controller.listMine);

export default router;