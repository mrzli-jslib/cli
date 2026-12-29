import { defineConfig, type ViteUserConfig } from 'vitest/config';

const config: ViteUserConfig = defineConfig({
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
    // of the libraries that it depends on.
    dir: 'test',
    // In milliseconds. While other checks keep every processor busy, a correct
    // test or hook can take longer than Vitest's defaults of 5 and 10 seconds.
    testTimeout: 30_000,
    hookTimeout: 30_000,
    typecheck: {
      enabled: true,
      // The tests' configuration, which references the source's, so that
      // TypeScript's build mode checks both, as the typecheck script does.
      tsconfig: 'tsconfig.node.json',
      build: true,
    },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/index.ts'],
      reporter: [['text', { skipFull: false }]],
    },
  },
});

export default config;
