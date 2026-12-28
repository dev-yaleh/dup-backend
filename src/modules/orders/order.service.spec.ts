import { OrderService } from "./order.service";
import { pool } from "../../shared/config/database";

jest.mock("../../shared/config/database", () => ({
  pool: {
    getConnection: jest.fn(),
  },
}));

describe("OrderService.create (regras críticas)", () => {
  const orderService = new OrderService();

  const makeMockConnection = () => ({
    beginTransaction: jest.fn(),
    commit: jest.fn(),
    rollback: jest.fn(),
    release: jest.fn(),
    query: jest.fn(),
    execute: jest.fn(),
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("deve calcular desconto percentual corretamente e baixar o estoque do SKU", async () => {
    const conn = makeMockConnection();
    (pool.getConnection as jest.Mock).mockResolvedValue(conn);

    // 1. Produto encontrado: R$ 200,00 com 15% de desconto -> R$ 170,00
    conn.query
      .mockResolvedValueOnce([
        [{ id: 1, name: "Jaqueta Varsity", price: "200.00", discount_percent: 15 }],
      ])
      // 2. Variante (SKU) encontrada com estoque 5
      .mockResolvedValueOnce([
        [{ id: 10, sku: "VAR-BLK-G", color: "Preto", size: "G", stock: 5 }],
      ]);

    // 3. UPDATE estoque, 4. INSERT orders, 5. INSERT order_items
    conn.execute
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([{ insertId: 99 }])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);

    const result = await orderService.create({
      userId: 42,
      paymentMethod: "PIX",
      shippingAddress: { city: "São Paulo" },
      items: [{ productId: 1, variantId: 10, quantity: 2 }],
    });

    expect(result.orderId).toBe(99);
    expect(result.totalAmount).toBe(340); // 2 * 170.00
    expect(conn.beginTransaction).toHaveBeenCalledTimes(1);
    expect(conn.commit).toHaveBeenCalledTimes(1);
    expect(conn.rollback).not.toHaveBeenCalled();
    expect(conn.release).toHaveBeenCalledTimes(1);
  });

  it("deve fazer rollback e lançar 409 se o estoque do SKU for insuficiente", async () => {
    const conn = makeMockConnection();
    (pool.getConnection as jest.Mock).mockResolvedValue(conn);

    conn.query
      .mockResolvedValueOnce([
        [{ id: 1, name: "Sneaker High", price: "500.00", discount_percent: 0 }],
      ])
      .mockResolvedValueOnce([
        [{ id: 11, sku: "SNK-WHT-42", color: "Branco", size: "42", stock: 1 }],
      ]);

    await expect(
      orderService.create({
        userId: 42,
        paymentMethod: "CARTAO_CREDITO",
        shippingAddress: { city: "Santos" },
        items: [{ productId: 1, variantId: 11, quantity: 2 }],
      })
    ).rejects.toMatchObject({ statusCode: 409 });

    expect(conn.rollback).toHaveBeenCalledTimes(1);
    expect(conn.commit).not.toHaveBeenCalled();
    expect(conn.release).toHaveBeenCalledTimes(1);
  });

  it("deve permitir apenas 1 compra em requisições concorrentes para o último SKU e fazer rollback na segunda", async () => {
    let currentStock = 1; // apenas 1 unidade disponível
    let releaseLock: (() => void) | null = null;
    let isLocked = false;

    const acquireLock = () =>
      new Promise<void>((resolve) => {
        if (!isLocked) {
          isLocked = true;
          resolve();
        } else {
          releaseLock = resolve;
        }
      });

    const unlock = () => {
      if (releaseLock) {
        const next = releaseLock;
        releaseLock = null;
        next();
      } else {
        isLocked = false;
      }
    };

    const makeConcurrentConn = () => ({
      beginTransaction: jest.fn(),
      commit: jest.fn(async () => unlock()),
      rollback: jest.fn(async () => unlock()),
      release: jest.fn(),
      query: jest.fn(async (sql: string) => {
        if (sql.includes("FROM products")) {
          return [[{ id: 1, name: "Sneaker High", price: "500.00", discount_percent: 0 }]];
        }
        if (sql.includes("FROM product_variants")) {
          if (sql.includes("FOR UPDATE")) {
            await acquireLock(); // simula o lock de linha do MySQL
          }
          return [[{ id: 11, sku: "SNK-WHT-42", color: "Branco", size: "42", stock: currentStock }]];
        }
        return [[]];
      }),
      execute: jest.fn(async (sql: string, params: unknown[]) => {
        if (sql.includes("UPDATE product_variants")) {
          const qty = Number(params[0]);
          currentStock -= qty;
          return [{ affectedRows: 1 }];
        }
        if (sql.includes("INSERT INTO orders")) {
          return [{ insertId: 200 }];
        }
        return [{ affectedRows: 1 }];
      }),
    });

    const conn1 = makeConcurrentConn();
    const conn2 = makeConcurrentConn();

    (pool.getConnection as jest.Mock)
      .mockResolvedValueOnce(conn1)
      .mockResolvedValueOnce(conn2);

    const payload = {
      userId: 42,
      paymentMethod: "PIX" as const,
      shippingAddress: { city: "Santos" },
      items: [{ productId: 1, variantId: 11, quantity: 1 }],
    };

    const [order1, order2] = await Promise.allSettled([
      orderService.create(payload),
      orderService.create(payload),
    ]);

    // Pedido 1 compra a última unidade
    expect(order1.status).toBe("fulfilled");
    expect(conn1.commit).toHaveBeenCalledTimes(1);
    expect(conn1.rollback).not.toHaveBeenCalled();

    // Pedido 2 sofre bloqueio 409 e faz rollback completo
    expect(order2.status).toBe("rejected");
    if (order2.status === "rejected") {
      expect(order2.reason.statusCode).toBe(409);
    }
    expect(conn2.rollback).toHaveBeenCalledTimes(1);
    expect(conn2.commit).not.toHaveBeenCalled();

    // Estoque nunca fica negativo e ambas conexões são liberadas
    expect(currentStock).toBe(0);
    expect(conn1.release).toHaveBeenCalledTimes(1);
    expect(conn2.release).toHaveBeenCalledTimes(1);
  });
});