import { defineConfig } from 'vitest/config';

export default defineConfig({ test: { include: ['apps/mobile-rn/tests/**/*.test.mjs'] } });
