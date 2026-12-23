import type { DiscountLevel } from '../shared/types';

const DISCOUNT_PERCENT: Record<DiscountLevel, number> = { Bronze: 10, Silver: 15, Gold: 20 };

/**
 * Takes the discount off a price in cents and rounds half up to a whole cent.
 * Example: 995 at 10% off is 895.5, which becomes 896.
 * Adding 50 before dividing by 100 is what rounds a half upwards.
 */
export function discountedPriceCents(listPriceCents: number, level: DiscountLevel): number {
  const percentToPay = 100 - DISCOUNT_PERCENT[level];
  return Math.floor((listPriceCents * percentToPay + 50) / 100);
}
