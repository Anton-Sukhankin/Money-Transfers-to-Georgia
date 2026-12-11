import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  appType: 'mpa',
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        app: fileURLToPath(new URL('index.html', import.meta.url)),
        phone: fileURLToPath(new URL('phone/index.html', import.meta.url)),
      },
    },
  },
  server: { host: '127.0.0.1', port: 6419, strictPort: true,
    fs: { allow: [fileURLToPath(new URL('..', import.meta.url))] } },
});
