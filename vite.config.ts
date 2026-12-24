import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';
import {prerenderSeoRoutesPlugin} from './src/seo/prerenderSeoPlugin';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  const adSenseClientId = env.VITE_ADSENSE_CLIENT_ID || process.env.VITE_ADSENSE_CLIENT_ID || '';

  return {
    plugins: [react(), tailwindcss(), prerenderSeoRoutesPlugin(adSenseClientId)],
    define: {
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore'],
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      allowedHosts: true,
    },
    preview: {
      allowedHosts: true,
    },
  };
});
