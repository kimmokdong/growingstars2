import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  server: { strictPort: false },
  build: {
    assetsInlineLimit: 2_000_000,
    cssCodeSplit: false,
    chunkSizeWarningLimit: 1300,
    target: 'es2022',
    rollupOptions: { output: { inlineDynamicImports: true } }
  }
})
