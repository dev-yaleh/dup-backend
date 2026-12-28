import { Router } from "express";
import { ProductController } from "./product.controller";
import { ensureAuth, ensureAdmin } from "../../shared/middlewares/auth.middleware";
import { upload } from "../../shared/middlewares/upload.middleware";

const productRoutes = Router();
const controller = new ProductController();

// Cadastro com até 10 fotos
productRoutes.post(
  "/",
  ensureAuth,
  ensureAdmin,
  upload.array("images", 10),
  controller.create
);

// Atualização mantendo fotos antigas + enviando novas
productRoutes.put(
  "/:id",
  ensureAuth,
  ensureAdmin,
  upload.array("images", 10),
  controller.update
);

export { productRoutes };