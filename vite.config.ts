import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, __dirname, '');
  const supabaseUrl = (env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');

  const mediaProxy = supabaseUrl
    ? {
        '/media/b2': {
          target: `${supabaseUrl}/functions/v1/b2-storage`,
          changeOrigin: true,
          rewrite: (reqPath: string) =>
            `?key=${encodeURIComponent(reqPath.replace(/^\/media\/b2\//, ''))}`,
        },
        '/media': {
          target: `${supabaseUrl}/storage/v1/object/public/portfolio-assets`,
          changeOrigin: true,
          rewrite: (reqPath: string) => reqPath.replace(/^\/media/, ''),
        },
      }
    : undefined;

  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." still resolve in production builds.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
      proxy: mediaProxy,
    },
    preview: {
      proxy: mediaProxy,
    },
  };
});
