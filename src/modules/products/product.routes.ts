import { Router } from "express";
import { ProductController } from "./product.controller";
import { ensureAuth, ensureAdmin } from "../../shared/middlewares/auth.middleware";
import { upload } from "../../shared/middlewares/upload.middleware";

const productRoutes = Router();
const controller = new ProductController();

// Listagem pública da vitrine (ignora produtos com soft delete)
productRoutes.get("/", controller.list);

// Busca produto por ID (ignora produtos com soft delete)
productRoutes.get("/:id", controller.findById);

// Cadastro com até 10 fotos (Exclusivo ADM)
productRoutes.post(
  "/",
  ensureAuth,
  ensureAdmin,
  upload.array("images", 10),
  controller.create
);

// Atualização mantendo fotos antigas + enviando novas (Exclusivo ADM)
productRoutes.put(
  "/:id",
  ensureAuth,
  ensureAdmin,
  upload.array("images", 10),
  controller.update
);

// Soft Delete - marca deleted_at (Exclusivo ADM)
productRoutes.delete(
  "/:id",
  ensureAuth,
  ensureAdmin,
  controller.remove
);

// Restaurar produto da lixeira (Exclusivo ADM)
productRoutes.patch(
  "/:id/restore",
  ensureAuth,
  ensureAdmin,
  controller.restore
);

export { productRoutes };