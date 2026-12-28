import mysql from "mysql2/promise";
import { pool } from "../../shared/config/database";

export class CategoryService {
  async list() {
    const [rows] = await pool.query(`SELECT * FROM categories ORDER BY name ASC`);
    return rows;
  }

  async create(name: string, slug?: string) {
    const finalSlug = slug || name.toLowerCase().replace(/\s+/g, "-");
    const [result] = await pool.query<mysql.ResultSetHeader>(
      `INSERT INTO categories (name, slug) VALUES (?, ?)`,
      [name, finalSlug]
    );
    return { id: result.insertId, name, slug: finalSlug };
  }

  async remove(id: string) {
    await pool.query(`DELETE FROM categories WHERE id = ?`, [id]);
  }
}