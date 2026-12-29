import { pool } from "../../shared/config/database";
import { AppError } from "../../shared/middlewares/error.middleware";

export interface ProductInput {
  name: string;
  description?: string;
  price: number;
  discountPercent?: number;
  stock?: number;
  categoryId?: number | null;
  colors: string[];
  sizes: string[];
  images: string[];
}

export class ProductService {
  // Listagem pública da vitrine (esconde produtos deletados)
  async list() {
    const { rows } = await pool.query(
      `SELECT * FROM products WHERE deleted_at IS NULL ORDER BY name ASC`
    );
    return rows;
  }

  // Busca por ID (ignora deletados)
  async findById(id: string) {
    const { rows } = await pool.query(
      `SELECT * FROM products WHERE id = $1 AND deleted_at IS NULL LIMIT 1`,
      [id]
    );

    if (rows.length === 0) {
      throw new AppError("Produto não encontrado.", 404);
    }

    return rows[0];
  }

  async create(data: ProductInput) {
    const { rows } = await pool.query(
      `INSERT INTO products
        (name, description, price, discount_percent, stock, category_id, colors, sizes, images)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id`,
      [
        data.name,
        data.description || "",
        data.price,
        data.discountPercent || 0,
        data.stock || 0,
        data.categoryId || null,
        JSON.stringify(data.colors),
        JSON.stringify(data.sizes),
        JSON.stringify(data.images),
      ]
    );
    return { id: rows[0].id, images: data.images };
  }

  async update(id: string, data: ProductInput) {
    const { rowCount } = await pool.query(
      `UPDATE products
       SET name = $1, description = $2, price = $3, discount_percent = $4, stock = $5,
           category_id = $6, colors = $7, sizes = $8, images = $9
       WHERE id = $10 AND deleted_at IS NULL`,
      [
        data.name,
        data.description || "",
        data.price,
        data.discountPercent || 0,
        data.stock || 0,
        data.categoryId || null,
        JSON.stringify(data.colors),
        JSON.stringify(data.sizes),
        JSON.stringify(data.images),
        id,
      ]
    );

    if (rowCount === 0) {
      throw new AppError("Produto não encontrado ou já removido.", 404);
    }

    return { id, images: data.images };
  }

  // Soft Delete: marca deleted_at em vez de apagar do banco
  async remove(id: string) {
    const { rowCount } = await pool.query(
      `UPDATE products
       SET deleted_at = NOW()
       WHERE id = $1 AND deleted_at IS NULL`,
      [id]
    );

    if (rowCount === 0) {
      throw new AppError("Produto não encontrado ou já removido.", 404);
    }

    return { id, deleted: true };
  }

  // Restaurar produto da lixeira (opcional para o painel ADM)
  async restore(id: string) {
    const { rowCount } = await pool.query(
      `UPDATE products
       SET deleted_at = NULL
       WHERE id = $1 AND deleted_at IS NOT NULL`,
      [id]
    );

    if (rowCount === 0) {
      throw new AppError("Produto não encontrado na lixeira.", 404);
    }

    return { id, restored: true };
  }
}