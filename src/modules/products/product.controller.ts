import { Request, Response, NextFunction } from "express";
import { ProductService } from "./product.service";

const productService = new ProductService();

export class ProductController {
  async list(_req: Request, res: Response, next: NextFunction) {
    try {
      const products = await productService.list();
      return res.json(products);
    } catch (err) {
      return next(err);
    }
  }

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const files = (req.files as Express.Multer.File[]) || [];
      const imageUrls = files.map((file) => `/uploads/${file.filename}`);

      const { name, description, price, discountPercent, stock, categoryId, colors, sizes } = req.body;
      const result = await productService.create({
        name,
        description,
        price: Number(price),
        discountPercent: Number(discountPercent || 0),
        stock: Number(stock || 0),
        categoryId: categoryId ? Number(categoryId) : null,
        colors: JSON.parse(colors || "[]"),
        sizes: JSON.parse(sizes || "[]"),
        images: imageUrls,
      });

      return res.status(201).json({ message: "Produto cadastrado com sucesso!", ...result });
    } catch (err) {
      return next(err);
    }
  }

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const files = (req.files as Express.Multer.File[]) || [];
      const newImageUrls = files.map((file) => `/uploads/${file.filename}`);
      const existingImages: string[] = JSON.parse(req.body.existingImages || "[]");

      const { name, description, price, discountPercent, stock, categoryId, colors, sizes } = req.body;
      const result = await productService.update(String(req.params.id), {
        name,
        description,
        price: Number(price),
        discountPercent: Number(discountPercent || 0),
        stock: Number(stock || 0),
        categoryId: categoryId ? Number(categoryId) : null,
        colors: JSON.parse(colors || "[]"),
        sizes: JSON.parse(sizes || "[]"),
        images: [...existingImages, ...newImageUrls],
      });

      return res.json({ message: "Produto atualizado com sucesso!", ...result });
    } catch (err) {
      return next(err);
    }
  }

  async remove(req: Request, res: Response, next: NextFunction) {
    try {
      await productService.remove(String(req.params.id));
      return res.status(204).send();
    } catch (err) {
      return next(err);
    }
  }
}