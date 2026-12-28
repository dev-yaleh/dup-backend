import { Router } from "express";
import authRoutes from "./modules/auth/auth.routes";
import categoryRoutes from "./modules/categories/category.routes";
import orderRoutes from "./modules/orders/order.routes";
import { productRoutes } from "./modules/products/product.routes";

const router = Router();

router.get("/health", (_req, res) => res.json({ status: "ok", service: "dup-backend" }));

router.use("/auth", authRoutes);
router.use("/categories", categoryRoutes);
router.use("/products", productRoutes);
router.use("/", orderRoutes);

export default router;