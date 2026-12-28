import { Router } from "express";
import { CategoryController } from "./category.controller";
import { ensureAuth, ensureAdmin } from "../../shared/middlewares/auth.middleware";

const router = Router();
const controller = new CategoryController();

router.get("/", controller.list);
router.post("/", ensureAuth, ensureAdmin, controller.create);
router.delete("/:id", ensureAuth, ensureAdmin, controller.remove);

export default router;