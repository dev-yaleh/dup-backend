import { Router } from "express";
import { ProductController } from "./product.controller";
import { ensureAuth, ensureAdmin } from "../../shared/middlewares/auth.middleware";
import { upload } from "../../shared/config/upload";

const router = Router();
const controller = new ProductController();

router.get("/", controller.list);
router.post("/", ensureAuth, ensureAdmin, upload.array("images", 10), controller.create);
router.put("/:id", ensureAuth, ensureAdmin, upload.array("images", 10), controller.update);
router.delete("/:id", ensureAuth, ensureAdmin, controller.remove);

export default router;