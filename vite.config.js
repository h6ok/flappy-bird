import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      input: ['index.html', 'skylance/index.html'],
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.js', 'skylance/src/**/*.test.js'],
  },
});
