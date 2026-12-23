import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { globalSetup: ['test/database.setup.ts'], testTimeout: 15_000 },
});
