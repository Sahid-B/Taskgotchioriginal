import type { ProxyOptions } from 'vite';

/** Propaga también el aborto que ocurre ANTES de recibir las cabeceras de Netty. */
export const configureReactiveProxy: NonNullable<ProxyOptions['configure']> = proxy => {
  proxy.on('proxyReq', (upstream, incoming, downstream) => {
    const abort = () => upstream.destroy();
    if (incoming.aborted || downstream.destroyed || downstream.writableEnded) { abort(); return; }
    incoming.once('aborted', abort);
    downstream.once('close', abort);
    upstream.once('close', () => {
      incoming.off('aborted', abort);
      downstream.off('close', abort);
    });
  });
  proxy.on('proxyRes', (upstream, _request, downstream) => {
    const close = () => upstream.destroy();
    // El cierre puede haberse producido mientras el backend preparaba la respuesta.
    if (downstream.destroyed || downstream.writableEnded) { close(); return; }
    downstream.once('close', close);
    upstream.once('close', () => downstream.off('close', close));
  });
};
