import { pool } from "../../shared/config/database";
import { AppError } from "../../shared/middlewares/error.middleware";

export interface ProductImageItem {
  url: string;
  thumbUrl?: string;
  color: string;
  isCover?: boolean;
}

export interface ProductVariantInput {
  id?: number;
  sku?: string;
  color: string;
  size: string;
  stock: number;
}

export interface SaveProductDTO {
  name: string;
  description?: string;
  price: number;
  discountPercent?: number;
  categoryId?: number | null;
  variants: ProductVariantInput[];
  images: ProductImageItem[];
}

function buildSku(productName: string, color: string, size: string, index: number): string {
  const clean = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]/g, "")
      .toUpperCase();

  return `${clean(productName).slice(0, 4)}-${clean(color).slice(0, 4)}-${clean(size)}-${index + 1}`;
}

export class ProductService {

  async findById(id: number) {
    const { rows } = await pool.query(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE p.id = $1 AND p.deleted_at IS NULL`,
      [id]
    );

    const product = rows[0];
    if (!product) {
      throw new AppError("Produto não encontrado.", 404);
    }

    const { rows: variants } = await pool.query(
      `SELECT id, product_id, sku, color, size, stock
       FROM product_variants
       WHERE product_id = $1
       ORDER BY color ASC, size ASC`,
      [id]
    );

    return { ...product, variants };
  }

  async remove(id: number) {
    const { rowCount } = await pool.query(
      `UPDATE products
       SET deleted_at = NOW(), updated_at = NOW()
       WHERE id = $1 AND deleted_at IS NULL`,
      [id]
    );

    if (rowCount === 0) {
      throw new AppError("Produto não encontrado.", 404);
    }
  }

  async restore(id: number) {
    const { rows } = await pool.query(
      `UPDATE products
       SET deleted_at = NULL, updated_at = NOW()
       WHERE id = $1 AND deleted_at IS NOT NULL
       RETURNING *`,
      [id]
    );

    if (rows.length === 0) {
      throw new AppError("Produto não encontrado na lixeira.", 404);
    }

    return rows[0];
  }

  async list() {
    const { rows: products } = await pool.query(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE p.deleted_at IS NULL
       ORDER BY p.name ASC`
    );

    if (products.length === 0) return [];

    const productIds = products.map((p) => p.id);
    const { rows: variants } = await pool.query(
      `SELECT id, product_id, sku, color, size, stock
       FROM product_variants
       WHERE product_id = ANY($1::int[])
       ORDER BY color ASC, size ASC`,
      [productIds]
    );

    const variantsByProduct = new Map<number, any[]>();
    for (const v of variants) {
      const list = variantsByProduct.get(v.product_id) || [];
      list.push(v);
      variantsByProduct.set(v.product_id, list);
    }

    return products.map((p) => ({
      ...p,
      variants: variantsByProduct.get(p.id) || [],
    }));
  }

  async create(data: SaveProductDTO) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const colors = Array.from(new Set(data.variants.map((v) => v.color)));
      const sizes = Array.from(new Set(data.variants.map((v) => v.size)));
      const totalStock = data.variants.reduce((acc, v) => acc + Number(v.stock || 0), 0);

      const { rows } = await client.query(
        `INSERT INTO products
          (name, description, price, discount_percent, stock, category_id, colors, sizes, images)
         VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9::jsonb)
         RETURNING *`,
        [
          data.name,
          data.description || "",
          Number(data.price),
          Number(data.discountPercent || 0),
          totalStock,
          data.categoryId || null,
          JSON.stringify(colors),
          JSON.stringify(sizes),
          JSON.stringify(data.images),
        ]
      );

      const product = rows[0];
      const insertedVariants = [];

      for (let i = 0; i < data.variants.length; i++) {
        const v = data.variants[i];
        const sku = v.sku?.trim() || buildSku(data.name, v.color, v.size, i);

        const { rows: vRows } = await client.query(
          `INSERT INTO product_variants (product_id, sku, color, size, stock)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING id, product_id, sku, color, size, stock`,
          [product.id, sku, v.color, v.size, Number(v.stock)]
        );
        insertedVariants.push(vRows[0]);
      }

      await client.query("COMMIT");
      return { ...product, variants: insertedVariants };
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }

  async update(id: number, data: SaveProductDTO) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const exists = await client.query(
        `SELECT id FROM products WHERE id = $1 AND deleted_at IS NULL`,
        [id]
      );
      if (exists.rowCount === 0) {
        throw new AppError("Produto não encontrado.", 404);
      }

      const colors = Array.from(new Set(data.variants.map((v) => v.color)));
      const sizes = Array.from(new Set(data.variants.map((v) => v.size)));
      const totalStock = data.variants.reduce((acc, v) => acc + Number(v.stock || 0), 0);

      const { rows } = await client.query(
        `UPDATE products
         SET name = $1,
             description = $2,
             price = $3,
             discount_percent = $4,
             stock = $5,
             category_id = $6,
             colors = $7::jsonb,
             sizes = $8::jsonb,
             images = $9::jsonb,
             updated_at = NOW()
         WHERE id = $10
         RETURNING *`,
        [
          data.name,
          data.description || "",
          Number(data.price),
          Number(data.discountPercent || 0),
          totalStock,
          data.categoryId || null,
          JSON.stringify(colors),
          JSON.stringify(sizes),
          JSON.stringify(data.images),
          id,
        ]
      );

      // Substitui as variantes antigas pelas novas (mantendo o estoque sincronizado)
      await client.query(`DELETE FROM product_variants WHERE product_id = $1`, [id]);

      const updatedVariants = [];
      for (let i = 0; i < data.variants.length; i++) {
        const v = data.variants[i];
        const sku = v.sku?.trim() || buildSku(data.name, v.color, v.size, i);

        const { rows: vRows } = await client.query(
          `INSERT INTO product_variants (product_id, sku, color, size, stock)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING id, product_id, sku, color, size, stock`,
          [id, sku, v.color, v.size, Number(v.stock)]
        );
        updatedVariants.push(vRows[0]);
      }

      await client.query("COMMIT");
      return { ...rows[0], variants: updatedVariants };
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }
}