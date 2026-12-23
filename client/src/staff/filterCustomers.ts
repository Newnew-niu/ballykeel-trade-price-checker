import type { Customer } from '../../../shared/types';

/** Returns the customers whose name, username or discount level contains the search text. */
export function filterCustomers(customers: Customer[], search: string): Customer[] {
  const text = search.trim().toLowerCase();
  // Every string contains an empty string, so an empty search returns everyone.
  return customers.filter((customer) =>
    [customer.displayName, customer.username, customer.discountLevel].some((field) =>
      field.toLowerCase().includes(text),
    ),
  );
}
