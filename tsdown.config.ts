import { defineConfig, type UserConfig } from 'tsdown';

const config: UserConfig = defineConfig({
  platform: 'neutral',
  target: 'es2025',
  unbundle: true,
  // tsconfig.json only references the configurations of the library's parts,
  // so the build names the source's, which also turns on its declarations.
  tsconfig: 'tsconfig.src.json',
  deps: {
    neverBundle: true,
  },
});

export default config;
