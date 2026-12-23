import { existsSync } from 'node:fs';

// Load settings from .env if the file exists. See .env.example.
if (existsSync('.env')) process.loadEnvFile('.env');

export const PORT = Number(process.env.PORT) || 3000;
export const DATABASE_PATH = process.env.DATABASE_PATH || 'ballykeel.db';
