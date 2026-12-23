/** Shows whole cents as euro with two decimal places: 4850 becomes "€48.50". */
export function formatCents(cents: number): string {
  const euro = Math.floor(cents / 100);
  const remainder = String(cents % 100).padStart(2, '0');
  return `€${euro}.${remainder}`;
}
