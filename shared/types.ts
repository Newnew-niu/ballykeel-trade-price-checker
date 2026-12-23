// Types used by both the server and the browser.

export type Role = 'staff' | 'customer';
export type DiscountLevel = 'Bronze' | 'Silver' | 'Gold';

/** The logged-in user, as sent to the browser. Never includes the password hash. */
export interface CurrentUser {
  username: string;
  displayName: string;
  role: Role;
  /** Staff do not have a discount level. */
  discountLevel: DiscountLevel | null;
}

/** A part as stored in the database. Prices are always whole cents: 48.50 is 4850. */
export interface Part {
  partNumber: string;
  description: string;
  listPriceCents: number;
  stock: number;
}

export interface UpdatedPart {
  before: Part;
  after: Part;
}

export interface InvalidRow {
  rowNumber: number;
  partNumber: string;
  reasons: string[];
}

export interface DuplicateRow {
  rowNumber: number;
  /** The price exactly as typed in the file, because an invalid row may not hold a number. */
  listPrice: string;
  outcome: 'used' | 'ignored' | 'invalid';
}

export interface DuplicateWarning {
  partNumber: string;
  rows: DuplicateRow[];
}

/** What an import would do. Nothing has been changed yet. */
export interface ImportPreview {
  /** Sent back on Confirm. Null when there is nothing to change. */
  previewId: string | null;
  fileName: string;
  newParts: Part[];
  updatedParts: UpdatedPart[];
  unchangedCount: number;
  invalidRows: InvalidRow[];
  duplicates: DuplicateWarning[];
}

/** The import that can be undone. */
export interface LastImport {
  fileName: string;
  importedAt: string;
}

export interface Customer {
  id: number;
  username: string;
  displayName: string;
  discountLevel: DiscountLevel;
}

/** A part as shown to a customer. Leaves out the list price and the exact stock count. */
export interface CustomerPart {
  partNumber: string;
  description: string;
  /** This customer's own price, after their discount and excluding VAT. */
  yourPriceCents: number;
  inStock: boolean;
}

export interface CustomerSearchResult {
  /** The level used for these prices, so the page always shows the matching one. */
  discountLevel: DiscountLevel;
  parts: CustomerPart[];
  /** True when more parts matched than are shown. */
  hasMore: boolean;
}
