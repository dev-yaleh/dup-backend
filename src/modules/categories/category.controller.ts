import { Request, Response, NextFunction } from "express";
import { CategoryService } from "./category.service";
import { categorySchema } from "./category.schema";

const categoryService = new CategoryService();

export class CategoryController {
  async list(_req: Request, res: Response, next: NextFunction) {
    try {
      const categories = await categoryService.list();
      return res.json(categories);
    } catch (err) {
      return next(err);
    }
  }

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const { name, slug } = categorySchema.parse(req.body);
      const category = await categoryService.create(name, slug);
      return res.status(201).json(category);
    } catch (err) {
      return next(err);
    }
  }

  async remove(req: Request, res: Response, next: NextFunction) {
    try {
      await categoryService.remove(String(req.params.id));
      return res.status(204).send();
    } catch (err) {
      return next(err);
    }
  }
}