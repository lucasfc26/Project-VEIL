import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  // A pasta de arte do repositório é servida como está: mapa, sprites e interface.
  publicDir: fileURLToPath(new URL('../../assets', import.meta.url)),
  server: { port: 5173, strictPort: true },
  // O Phaser sozinho passa do limite padrão; ele fica em um chunk próprio, carregado sob demanda.
  build: { chunkSizeWarningLimit: 1600 },
});
