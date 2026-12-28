import { Router } from "express";
import { PaymentController } from "./payment.controller";
import { ensureAuth } from "../../shared/middlewares/auth.middleware";

const paymentRoutes = Router();
const controller = new PaymentController();

paymentRoutes.post("/pix", ensureAuth, controller.createPix);
paymentRoutes.post("/webhook", controller.webhook);

export { paymentRoutes };