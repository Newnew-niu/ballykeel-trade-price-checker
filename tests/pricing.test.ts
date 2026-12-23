import { describe, expect, it } from 'vitest';
import { discountedPriceCents } from '../server/pricing';
import { formatCents } from '../shared/money';

describe('discount calculation', () => {
  it.each([
    ['Bronze', 9000],
    ['Silver', 8500],
    ['Gold', 8000],
  ] as const)('%s pays the right price for a 100.00 part', (level, expected) => {
    expect(discountedPriceCents(10000, level)).toBe(expected);
  });

  it('rounds half a cent up: 10% off 9.95 is 8.955, which becomes 8.96', () => {
    expect(discountedPriceCents(995, 'Bronze')).toBe(896);
    expect(formatCents(discountedPriceCents(995, 'Bronze'))).toBe('€8.96');
  });

  it('otherwise rounds to the nearest cent', () => {
    expect(discountedPriceCents(1042, 'Gold')).toBe(834); // 833.6 goes up
    expect(discountedPriceCents(1043, 'Gold')).toBe(834); // 834.4 goes down
  });
});

describe('formatCents', () => {
  it.each([
    [0, '€0.00'],
    [5, '€0.05'],
    [1420, '€14.20'],
    [26500, '€265.00'],
  ])('shows %i cents as %s', (cents, text) => {
    expect(formatCents(cents)).toBe(text);
  });
});
