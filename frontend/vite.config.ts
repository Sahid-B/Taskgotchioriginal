import { defineConfig, loadEnv } from 'vite';
import type { ProxyOptions } from 'vite';
import react from '@vitejs/plugin-react';
import { configureReactiveProxy } from './proxyLifecycle';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'TASKGOTCHI_');
  const proxy: Record<string, ProxyOptions> = {
    // La ruta específica precede a /api. Authorization se transmite por header.
    '/api/v1/reactive': {
      target: env.TASKGOTCHI_REACTIVE_PROXY_TARGET || 'http://127.0.0.1:8081', changeOrigin: true, timeout: 0, proxyTimeout: 0,
      configure: configureReactiveProxy,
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
