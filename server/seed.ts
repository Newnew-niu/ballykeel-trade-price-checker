import { pathToFileURL } from 'node:url';
import bcrypt from 'bcryptjs';
import type { DiscountLevel, Role } from '../shared/types';
import { DATABASE_PATH } from './config';
import { openDatabase, type Db } from './db';

interface TestAccount {
  username: string;
  password: string;
  displayName: string;
  role: Role;
  discountLevel: DiscountLevel | null;
}

// Demo accounts only. These passwords are public, so never use them on a live site.
export const TEST_ACCOUNTS: TestAccount[] = [
  { username: 'mary', password: 'Mary-Staff-2026', displayName: 'Mary', role: 'staff', discountLevel: null },
  { username: 'garage-a', password: 'GarageA-Bronze-2026', displayName: 'Garage A', role: 'customer', discountLevel: 'Bronze' },
  { username: 'garage-b', password: 'GarageB-Silver-2026', displayName: 'Garage B', role: 'customer', discountLevel: 'Silver' },
  { username: 'garage-c', password: 'GarageC-Gold-2026', displayName: 'Garage C', role: 'customer', discountLevel: 'Gold' },
];

/**
 * Adds the test accounts. Accounts that already exist are left unchanged.
 * Most tests pass a low hashRounds value to run faster; the app always uses the default.
 */
export function seedUsers(db: Db, hashRounds = 10): void {
  const insertUser = db.prepare(`
    INSERT INTO users (username, password_hash, display_name, role, discount_level)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (username) DO NOTHING
  `);
  for (const account of TEST_ACCOUNTS) {
    const passwordHash = bcrypt.hashSync(account.password, hashRounds);
    insertUser.run(account.username, passwordHash, account.displayName, account.role, account.discountLevel);
  }
}

// Runs only for "npm run seed", not when a test imports this file.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const db = openDatabase(DATABASE_PATH);
  seedUsers(db);
  db.close();
  console.log(`Test accounts are ready in ${DATABASE_PATH}.`);
}
