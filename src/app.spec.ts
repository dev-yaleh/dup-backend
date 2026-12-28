import request from "supertest";
import jwt from "jsonwebtoken";
import app from "./app";
import { pool } from "./shared/config/database";

jest.mock("./shared/config/database", () => ({
  pool: {
    getConnection: jest.fn(),
    query: jest.fn(),
  },
}));

const JWT_SECRET = process.env.JWT_SECRET || "test-secret";

function makeToken(role: "USER" | "ADMIN", id = "1") {
  return jwt.sign({ id, role, email: `${role.toLowerCase()}@dup.com` }, JWT_SECRET, {
    expiresIn: "1h",
  });
}

describe("Integração HTTP — 3 Regras Críticas (Jest + Supertest)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.JWT_SECRET = JWT_SECRET;
  });

  // 1. RBAC: Usuário comum NÃO pode criar/alterar produtos
  it("deve bloquear USER com 403 Forbidden ao tentar criar produto (POST /api/products)", async () => {
    const userToken = makeToken("USER", "10");

    const res = await request(app)
      .post("/api/products")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ name: "Produto Hackeado", price: 1 });

    expect(res.status).toBe(403);
  });

  // 2. Desconto percentual + baixa de estoque no fluxo HTTP de pedido
  it("deve criar pedido com desconto percentual aplicado corretamente (POST /api/orders)", async () => {
    const userToken = makeToken("USER", "42");
    const mockConn = {
      beginTransaction: jest.fn(),
      commit: jest.fn(),
      rollback: jest.fn(),
      release: jest.fn(),
      query: jest
        .fn()
        .mockResolvedValueOnce([
          [{ id: 1, name: "Jaqueta Varsity", price: "200.00", discount_percent: 15 }],
        ])
        .mockResolvedValueOnce([
          [{ id: 10, sku: "VAR-BLK-G", color: "Preto", size: "G", stock: 5 }],
        ]),
      execute: jest
        .fn()
        .mockResolvedValueOnce([{ affectedRows: 1 }])
        .mockResolvedValueOnce([{ insertId: 123 }])
        .mockResolvedValueOnce([{ affectedRows: 1 }]),
    };

    (pool.getConnection as jest.Mock).mockResolvedValue(mockConn);

    const res = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${userToken}`)
      .send({
        paymentMethod: "PIX",
        shippingAddress: { city: "Santos" },
        items: [{ productId: 1, variantId: 10, quantity: 2 }],
      });

    expect(res.status).toBe(201);
    expect(res.body.orderId).toBe(123);
    expect(res.body.totalAmount).toBe(340); // 2 * (200 - 15%)
    expect(mockConn.commit).toHaveBeenCalledTimes(1);
    expect(mockConn.rollback).not.toHaveBeenCalled();
  });

  // 3. Transação atômica / Race condition de estoque
  it("deve retornar 409 e fazer rollback quando não há estoque suficiente para o SKU", async () => {
    const userToken = makeToken("USER", "42");
    const mockConn = {
      beginTransaction: jest.fn(),
      commit: jest.fn(),
      rollback: jest.fn(),
      release: jest.fn(),
      query: jest
        .fn()
        .mockResolvedValueOnce([
          [{ id: 1, name: "Sneaker High", price: "500.00", discount_percent: 0 }],
        ])
        .mockResolvedValueOnce([
          [{ id: 11, sku: "SNK-WHT-42", color: "Branco", size: "42", stock: 1 }],
        ]),
      execute: jest.fn(),
    };

    (pool.getConnection as jest.Mock).mockResolvedValue(mockConn);

    const res = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${userToken}`)
      .send({
        paymentMethod: "CARTAO_CREDITO",
        shippingAddress: { city: "São Paulo" },
        items: [{ productId: 1, variantId: 11, quantity: 2 }],
      });

    expect(res.status).toBe(409);
    expect(mockConn.rollback).toHaveBeenCalledTimes(1);
    expect(mockConn.commit).not.toHaveBeenCalled();
  });

  // 4. Bloqueio RBAC completo nas rotas de ADMIN
  describe("RBAC — Proteção de rotas exclusivas de ADMIN", () => {
    it("deve retornar 401 Unauthorized se tentar criar produto sem token JWT", async () => {
      const res = await request(app)
        .post("/api/products")
        .send({ name: "Sem Token", price: 100 });

      expect(res.status).toBe(401);
    });

    it.each([
      ["POST", "/api/products"],
      ["PUT", "/api/products/1"],
      ["POST", "/api/categories"],
      ["GET", "/api/admin/orders"],
      ["PATCH", "/api/admin/orders/1/status"],
    ])(
      "deve bloquear USER com 403 Forbidden em %s %s",
      async (method, endpoint) => {
        const userToken = makeToken("USER", "99");

        const req = (request(app) as any)[method.toLowerCase()](endpoint)
          .set("Authorization", `Bearer ${userToken}`);

        const res = await (method === "GET"
          ? req
          : req.send({ name: "Teste", price: 10, status: "PAGO" }));

        expect(res.status).toBe(403);
      }
    );

    it("deve permitir que ADMIN acesse a listagem de pedidos (GET /api/admin/orders)", async () => {
      const adminToken = makeToken("ADMIN", "1");

      (pool.query as jest.Mock).mockResolvedValueOnce([
        [{ id: 1, status: "PAGO", total_amount: 340 }],
      ]);

      const res = await request(app)
        .get("/api/admin/orders")
        .set("Authorization", `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });
  });
});