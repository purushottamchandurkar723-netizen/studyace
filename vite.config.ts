import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  return {
    plugins: [react(), tailwindcss()],
    define: {
      'process.env': {
        GEMINI_API_KEY: JSON.stringify(env.GEMINI_API_KEY || ''),
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // The hosted preview does not expose Vite's development WebSocket endpoint.
      // Disable HMR there to prevent the injected /@vite/client from repeatedly
      // attempting a WebSocket connection that closes before it opens.
      hmr: process.env.DISABLE_HMR !== 'true' && !process.env.VERCEL,
    },
  };
});
