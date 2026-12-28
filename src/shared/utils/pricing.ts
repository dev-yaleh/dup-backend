export function calculateDiscountedUnitPrice(
  price: number,
  discountPercent = 0
): number {
  const safePrice = Number.isFinite(price) && price > 0 ? price : 0;
  const safeDiscount = Number.isFinite(discountPercent)
    ? Math.min(100, Math.max(0, discountPercent))
    : 0;

  const priceInCents = Math.round(safePrice * 100);
  const discountedInCents = Math.round(
    priceInCents * (1 - safeDiscount / 100)
  );

  return Math.max(0, discountedInCents) / 100;
}

export function calculateItemTotal(
  price: number,
  discountPercent = 0,
  quantity = 1
): number {
  const safeQty = Number.isFinite(quantity) && quantity > 0 ? Math.floor(quantity) : 0;
  const unitInCents = Math.round(
    calculateDiscountedUnitPrice(price, discountPercent) * 100
  );

  return (unitInCents * safeQty) / 100;
}