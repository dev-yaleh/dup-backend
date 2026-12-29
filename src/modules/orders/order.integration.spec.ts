import request from "supertest";
import jwt from "jsonwebtoken";
import app from "../../app";
import { pool } from "../../shared/config/database";

const JWT_SECRET = process.env.JWT_SECRET || "test-secret";

function makeToken(role: "USER" | "ADMIN", id: number) {
  return jwt.sign({ id: String(id), role, email: `${role.toLowerCase()}@dup.com` }, JWT_SECRET, {
    expiresIn: "1h",
  });
}

describe("Integração Real (MySQL InnoDB) — Concorrência e Foreign Keys", () => {
  let userId: number;
  let productId: number;
  let variantId: number;

  beforeAll(async () => {
    process.env.JWT_SECRET = JWT_SECRET;

    // 1. Cria usuário de teste
    const [userRes] = await pool.execute<any>(
      `INSERT INTO users (name, email, password_hash, role, email_verified)
       VALUES ('Cliente Teste CI', 'ci-user@dup.com', 'hash_fake', 'USER', TRUE)`
    );
    userId = userRes.insertId;

    // 2. Cria categoria
    const [catRes] = await pool.execute<any>(
      `INSERT INTO categories (name, slug) VALUES ('Sneakers CI', 'sneakers-ci')`
    );
    const categoryId = catRes.insertId;

    // 3. Cria produto com desconto de 10% (incluindo colunas obrigatórias)
    const [prodRes] = await pool.execute<any>(
      `INSERT INTO products (name, price, discount_percent, stock, category_id, colors, sizes, images)
       VALUES ('Sneaker DUp CI', 200.00, 10, 1, ?, '[]', '[]', '[]')`,
      [categoryId]
    );
    productId = prodRes.insertId;

    // 4. Cria SKU com APENAS 1 unidade em estoque
    const [varRes] = await pool.execute<any>(
      `INSERT INTO product_variants (product_id, sku, color, size, stock)
       VALUES (?, 'DUP-CI-BLK-42', 'Preto', '42', 1)`,
      [productId]
    );
    variantId = varRes.insertId;
  });

  afterAll(async () => {
    try {
      // Limpa os dados respeitando as foreign keys e evitando bind com undefined
      if (productId) {
        await pool.execute("DELETE FROM order_items WHERE product_id = ?", [productId]);
      }
      if (userId) {
        await pool.execute("DELETE FROM orders WHERE user_id = ?", [userId]);
      }
      if (productId) {
        await pool.execute("DELETE FROM product_variants WHERE product_id = ?", [productId]);
        await pool.execute("DELETE FROM products WHERE id = ?", [productId]);
      }
      await pool.execute("DELETE FROM categories WHERE slug = 'sneakers-ci'");
      if (userId) {
        await pool.execute("DELETE FROM users WHERE id = ?", [userId]);
      }
    } finally {
      await pool.end();
    }
  });

  it("deve impedir overselling real com SELECT ... FOR UPDATE no MySQL", async () => {
    const token = makeToken("USER", userId);
    const payload = {
      paymentMethod: "PIX",
      shippingAddress: { city: "Santos" },
      items: [{ productId, variantId, quantity: 1 }],
    };

    // Dispara 2 compras simultâneas contra o banco real
    const [res1, res2] = await Promise.all([
      request(app)
        .post("/api/orders")
        .set("Authorization", `Bearer ${token}`)
        .send(payload),
      request(app)
        .post("/api/orders")
        .set("Authorization", `Bearer ${token}`)
        .send(payload),
    ]);

    const statuses = [res1.status, res2.status].sort();
    expect(statuses).toEqual([201, 409]);

    // O pedido aprovado deve ter o desconto real de 10% (200 -> 180)
    const winner = res1.status === 201 ? res1 : res2;
    expect(Number(winner.body.totalAmount)).toBe(180);

    // Confere no MySQL que o estoque ficou exatamente 0 (nunca negativo)
    const [rows] = await pool.query<any[]>(
      "SELECT stock FROM product_variants WHERE id = ?",
      [variantId]
    );
    expect(rows[0].stock).toBe(0);
  });
});