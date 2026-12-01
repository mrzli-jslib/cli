import { defineConfig } from 'tsdown';

export default defineConfig({
  platform: 'neutral',
  target: 'es2025',
  deps: {
    neverBundle: true,
  },
});
