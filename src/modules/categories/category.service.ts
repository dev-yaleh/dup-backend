import { pool } from "../../shared/config/database";

export class CategoryService {
  async list() {
    const { rows } = await pool.query(`SELECT * FROM categories ORDER BY name ASC`);
    return rows;
  }

  async create(name: string, slug?: string) {
    const finalSlug = slug || name.toLowerCase().replace(/\s+/g, "-");
    const { rows } = await pool.query(
      `INSERT INTO categories (name, slug) VALUES ($1, $2) RETURNING id`,
      [name, finalSlug]
    );
    return { id: rows[0].id, name, slug: finalSlug };
  }

  async remove(id: string) {
    await pool.query(`DELETE FROM categories WHERE id = $1`, [id]);
  }
}