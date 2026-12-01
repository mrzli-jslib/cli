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
    // Tests are in test/. Vitest follows symbolic links, so a scan from the
    // library's folder would also find, through .links/mrzli-jslib, the tests
    // of every library in the owner folder.
    dir: 'test',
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
