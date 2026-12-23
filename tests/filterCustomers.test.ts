import { describe, expect, it } from 'vitest';
import { filterCustomers } from '../client/src/staff/filterCustomers';
import type { Customer } from '../shared/types';

const customers: Customer[] = [
  { id: 1, displayName: 'Garage A', username: 'garage-a', discountLevel: 'Gold' },
  { id: 2, displayName: 'Murphy Motors', username: 'murphy1', discountLevel: 'Silver' },
  { id: 3, displayName: 'Quay Body Shop', username: 'qbs-cork', discountLevel: 'Gold' },
];

describe('customer search', () => {
  it.each([
    ['name', 'body shop', [3]],
    ['username', 'garage-a', [1]],
    ['discount level', 'gold', [1, 3]],
    ['part of a word', 'murph', [2]],
    ['text in any case with outer spaces', '  SILVER ', [2]],
    ['an empty box', '', [1, 2, 3]],
    ['spaces only', '   ', [1, 2, 3]],
    ['text that matches nobody', 'platinum', []],
  ])('finds customers by %s', (_name, search, ids) => {
    expect(filterCustomers(customers, search).map((customer) => customer.id)).toEqual(ids);
  });
});
