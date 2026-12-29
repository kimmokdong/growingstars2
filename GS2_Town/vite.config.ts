import { defineConfig } from 'vite'
import { plantAssets } from './tools/plantAssets.ts'
export default defineConfig({
  plugins:[plantAssets()],
  optimizeDeps:{entries:['index.html'],include:['three','three/addons/loaders/GLTFLoader.js','three/addons/utils/BufferGeometryUtils.js']},
  resolve:{dedupe:['three']},
  build: {
    target:'es2022',assetsInlineLimit:2048,chunkSizeWarningLimit:900,
    rollupOptions:{output:{manualChunks(id){
      if(id.includes('node_modules/three'))return 'three'
    }}}
  },
  server:{host:'127.0.0.1',fs:{allow:['.','../plant-lab/src']}},
})
