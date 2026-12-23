import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    target: 'es2020',
    lib: {
      entry: { index: 'src/index.ts', 'react/index': 'src/react/index.ts' },
      formats: ['es', 'cjs'],
    },
    rollupOptions: {
      external: /^react(?:\/|$)/,
    },
  },
});
