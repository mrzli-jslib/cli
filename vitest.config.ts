import { defineConfig } from 'vitest/config';

export default defineConfig({
  ssr: {
    resolve: {
      // Linked @mrzli-jslib/* libraries are read from their source. Vitest
      // adds this condition to its default ones.
      conditions: ['@mrzli-jslib/source'],
    },
  },
  test: {
    typecheck: {
      enabled: true,
    },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/index.ts'],
      reporter: [['text', { skipFull: false }]],
    },
  },
});
