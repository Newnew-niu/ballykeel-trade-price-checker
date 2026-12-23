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
