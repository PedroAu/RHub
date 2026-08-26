import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      {
        find: '@',
        replacement: path.join(__dirname, 'src'),
      },
      {
        find: /^@rhub\/([^/]+)\/(.+)$/,
        replacement: path.join(__dirname, '../../packages/$1/src/$2'),
      },
      {
        find: /^@rhub\/(.+)$/,
        replacement: path.join(__dirname, '../../packages/$1/src'),
      },
    ],
  },
  test: {
    environment: 'node',
    include: [
      'src/**/*.test.{ts,tsx}',
      '../../packages/**/*.test.{ts,tsx}',
      '../../tests/**/*.test.{ts,tsx}',
    ],
  },
});
