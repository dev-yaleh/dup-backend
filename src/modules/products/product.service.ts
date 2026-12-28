import mysql from "mysql2/promise";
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
    const [rows] = await pool.query(
      `SELECT * FROM products WHERE deleted_at IS NULL ORDER BY name ASC`
    );
    return rows;
  }

  // Busca por ID (ignora deletados)
  async findById(id: string) {
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT * FROM products WHERE id = ? AND deleted_at IS NULL LIMIT 1`,
      [id]
    );

    if (rows.length === 0) {
      throw new AppError("Produto não encontrado.", 404);
    }

    return rows[0];
  }

  async create(data: ProductInput) {
    const [result] = await pool.query<mysql.ResultSetHeader>(
      `INSERT INTO products
        (name, description, price, discount_percent, stock, category_id, colors, sizes, images)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
    return { id: result.insertId, images: data.images };
  }

  async update(id: string, data: ProductInput) {
    const [result] = await pool.query<mysql.ResultSetHeader>(
      `UPDATE products
       SET name = ?, description = ?, price = ?, discount_percent = ?, stock = ?,
           category_id = ?, colors = ?, sizes = ?, images = ?
       WHERE id = ? AND deleted_at IS NULL`,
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

    if (result.affectedRows === 0) {
      throw new AppError("Produto não encontrado ou já removido.", 404);
    }

    return { id, images: data.images };
  }

  // Soft Delete: marca deleted_at em vez de apagar do banco
  async remove(id: string) {
    const [result] = await pool.query<mysql.ResultSetHeader>(
      `UPDATE products
       SET deleted_at = NOW()
       WHERE id = ? AND deleted_at IS NULL`,
      [id]
    );

    if (result.affectedRows === 0) {
      throw new AppError("Produto não encontrado ou já removido.", 404);
    }

    return { id, deleted: true };
  }

  // Restaurar produto da lixeira (opcional para o painel ADM)
  async restore(id: string) {
    const [result] = await pool.query<mysql.ResultSetHeader>(
      `UPDATE products
       SET deleted_at = NULL
       WHERE id = ? AND deleted_at IS NOT NULL`,
      [id]
    );

    if (result.affectedRows === 0) {
      throw new AppError("Produto não encontrado na lixeira.", 404);
    }

    return { id, restored: true };
  }
}