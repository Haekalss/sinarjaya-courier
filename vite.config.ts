import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three/examples')) {
            return 'vendor-three-extras';
          }
          if (id.includes('node_modules/three')) {
            return 'vendor-three';
          }
          if (id.includes('/src/game/worldMap') || id.includes('/src/game/models')) {
            return 'game-world';
          }
          if (id.includes('/src/game/audio')) {
            return 'game-audio';
          }
          return undefined;
        },
      },
    },
  },
});
