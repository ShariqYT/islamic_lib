import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
export default defineConfig({ plugins: [react()], css: { postcss: { plugins: [] } }, resolve: { dedupe: ['react', 'react-dom'], alias: { adhan: fileURLToPath(new URL('./node_modules/adhan/lib/esm/Adhan.js', import.meta.url)) } }, clearScreen: false, server: { host: '0.0.0.0', port: 1421, strictPort: true, allowedHosts: true, proxy: { '/api/worship/hisn': { target: 'https://islamiclib.vercel.app', changeOrigin: true } }, fs: { allow: ['../..'] } } });
