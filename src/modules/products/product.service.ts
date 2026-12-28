import mysql from "mysql2/promise";
import { pool } from "../../shared/config/database";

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
  async list() {
    const [rows] = await pool.query(`SELECT * FROM products ORDER BY name ASC`);
    return rows;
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
    await pool.query(
      `UPDATE products
       SET name = ?, description = ?, price = ?, discount_percent = ?, stock = ?,
           category_id = ?, colors = ?, sizes = ?, images = ?
       WHERE id = ?`,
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
    return { id, images: data.images };
  }

  async remove(id: string) {
    await pool.query(`DELETE FROM products WHERE id = ?`, [id]);
  }
}