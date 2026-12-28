import {
  calculateDiscountedUnitPrice,
  calculateItemTotal,
} from "./pricing";

describe("calculateDiscountedUnitPrice & calculateItemTotal", () => {
  it("deve aplicar desconto percentual com arredondamento exato em centavos", () => {
    expect(calculateDiscountedUnitPrice(200, 15)).toBe(170);
    expect(calculateDiscountedUnitPrice(199.9, 15)).toBe(169.92);
    expect(calculateDiscountedUnitPrice(19.99, 10)).toBe(17.99);
  });

  it("nunca deve retornar valor negativo quando desconto for maior que 100%", () => {
    expect(calculateDiscountedUnitPrice(100, 150)).toBe(0);
    expect(calculateItemTotal(100, 200, 3)).toBe(0);
  });

  it("deve ignorar desconto negativo (não aumentar o preço)", () => {
    expect(calculateDiscountedUnitPrice(100, -25)).toBe(100);
  });

  it("deve retornar 0 se o preço base for negativo ou inválido", () => {
    expect(calculateDiscountedUnitPrice(-50, 10)).toBe(0);
    expect(calculateDiscountedUnitPrice(Number.NaN, 10)).toBe(0);
  });

  it("deve calcular corretamente o total de múltiplas unidades sem erro de float", () => {
    expect(calculateItemTotal(19.99, 15, 3)).toBe(50.97); // 3 * 16.99
  });
});