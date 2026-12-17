import { defineConfig, loadEnv } from 'vite';
import type { ProxyOptions } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'TASKGOTCHI_');
  const proxy: Record<string, ProxyOptions> = {
    // La ruta específica precede a /api. Authorization se transmite por header.
    '/api/v1/reactive': {
      target: env.TASKGOTCHI_REACTIVE_PROXY_TARGET || 'http://127.0.0.1:8081', changeOrigin: true, timeout: 0, proxyTimeout: 0,
      configure(proxy) {
        proxy.on('proxyRes', (upstream, _request, downstream) => {
          // Cancelar también Netty cuando el navegador deja de leer el SSE.
          const close = () => upstream.destroy();
          downstream.once('close', close);
          upstream.once('close', () => downstream.off('close', close));
        });
      },
    },
    '/api': { target: env.TASKGOTCHI_MVC_PROXY_TARGET || 'http://127.0.0.1:8080', changeOrigin: true },
  };
  return {
  plugins: [react()],
  server: {
    port: 5173,
    host: '127.0.0.1',
    strictPort: true,
    proxy,
  },
  preview: { proxy },
  };
});
