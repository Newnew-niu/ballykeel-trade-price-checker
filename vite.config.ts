import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  root: 'client',
  plugins: [react()],
  build: { outDir: '../dist', emptyOutDir: true },
  server: {
    port: 5173,
    // During development the browser talks to Vite, which forwards API calls to Express.
    proxy: { '/api': 'http://localhost:3000' },
  },
  test: { root: '.', include: ['tests/**/*.test.ts'], environment: 'node' },
});
