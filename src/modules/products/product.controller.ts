import { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { ProductService, ProductImageItem } from "./product.service";
import {
  productBodySchema,
  variantInputSchema,
  imageMetaItemSchema,
} from "./product.schema";
import { processProductImages } from "../../shared/middlewares/upload.middleware";

const productService = new ProductService();

function parseJsonField<T>(raw: unknown, fallback: T): T {
  if (!raw || typeof raw !== "string") return fallback;
  return JSON.parse(raw) as T;
}

export class ProductController {

  async findById(req: Request, res: Response, next: NextFunction) {
    try {
      const id = Number(req.params.id);
      const product = await productService.findById(id);
      return res.json(product);
    } catch (err) {
      return next(err);
    }
  }

  async remove(req: Request, res: Response, next: NextFunction) {
    try {
      const id = Number(req.params.id);
      await productService.remove(id);
      return res.status(204).send();
    } catch (err) {
      return next(err);
    }
  }

  async restore(req: Request, res: Response, next: NextFunction) {
    try {
      const id = Number(req.params.id);
      const product = await productService.restore(id);
      return res.json(product);
    } catch (err) {
      return next(err);
    }
  }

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
      const body = productBodySchema.parse(req.body);
      const variants = z
        .array(variantInputSchema)
        .min(1, "Adicione ao menos uma variação (cor/tamanho/estoque).")
        .parse(parseJsonField(req.body.variants, []));

      const imageMeta = z
        .array(imageMetaItemSchema)
        .parse(parseJsonField(req.body.imageMeta, []));

      const files = (req.files as Express.Multer.File[]) || [];
      const processed = await processProductImages(files);

      const images: ProductImageItem[] = processed.map((img, idx) => ({
        url: img.url,
        thumbUrl: img.thumbUrl,
        color: imageMeta[idx]?.color || variants[0].color,
        isCover: imageMeta[idx]?.isCover ?? idx === 0,
      }));

      const product = await productService.create({
        ...body,
        variants,
        images,
      });

      return res.status(201).json(product);
    } catch (err) {
      return next(err);
    }
  }

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const id = Number(req.params.id);
      const body = productBodySchema.parse(req.body);
      const variants = z
        .array(variantInputSchema)
        .min(1, "Adicione ao menos uma variação (cor/tamanho/estoque).")
        .parse(parseJsonField(req.body.variants, []));

      const existingImages = parseJsonField<ProductImageItem[]>(
        req.body.existingImages,
        []
      );
      const imageMeta = z
        .array(imageMetaItemSchema)
        .parse(parseJsonField(req.body.imageMeta, []));

      const files = (req.files as Express.Multer.File[]) || [];
      const processed = await processProductImages(files);

      const newImages: ProductImageItem[] = processed.map((img, idx) => ({
        url: img.url,
        thumbUrl: img.thumbUrl,
        color: imageMeta[idx]?.color || variants[0].color,
        isCover: imageMeta[idx]?.isCover ?? false,
      }));

      const product = await productService.update(id, {
        ...body,
        variants,
        images: [...existingImages, ...newImages],
      });

      return res.json(product);
    } catch (err) {
      return next(err);
    }
  }
}