import { Router } from "express";
import { AuthController } from "./auth.controller";

const router = Router();
const controller = new AuthController();

router.post("/register", controller.register);
router.get("/confirm-email", controller.confirmEmail);
router.post("/login", controller.loginUser);
router.post("/google", controller.loginGoogle);
router.post("/admin/login", controller.loginAdmin);
router.post("/logout", controller.logout);

export default router;