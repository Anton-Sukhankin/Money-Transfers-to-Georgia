import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        app: fileURLToPath(new URL('index.html', import.meta.url)),
        phone: fileURLToPath(new URL('phone/index.html', import.meta.url)),
        phoneLab: fileURLToPath(new URL('phone/lab.html', import.meta.url)),
        playground: fileURLToPath(new URL('playgrounds/index.html', import.meta.url)),
        playgroundResults: fileURLToPath(new URL('playgrounds/results/index.html', import.meta.url)),
        playgroundResultsVariants: fileURLToPath(new URL('playgrounds/results-variants/index.html', import.meta.url)),
        playgroundBanks: fileURLToPath(new URL('playgrounds/banks/index.html', import.meta.url)),
        playgroundDetailVariants: fileURLToPath(new URL('playgrounds/detail-variants/index.html', import.meta.url)),
        playgroundLaunchMotion: fileURLToPath(new URL('playgrounds/launch-motion/index.html', import.meta.url)),
        playgroundWordmark: fileURLToPath(new URL('playgrounds/launch-motion/wordmark.html', import.meta.url)),
        playgroundDiscs: fileURLToPath(new URL('playgrounds/launch-motion/discs.html', import.meta.url)),
        playgroundStart: fileURLToPath(new URL('playgrounds/launch-motion/start.html', import.meta.url)),
      },
    },
  },
  server: { host: '127.0.0.1', port: 6419, strictPort: true,
    fs: { allow: [fileURLToPath(new URL('..', import.meta.url))] } },
});
