// Carga el SDK de JavaScript de PayPal una sola vez. Solo recibe el Client ID (público);
// el Secret se queda en el backend.
export interface PayPalButtonsActions { restart: () => Promise<void> }
export interface PayPalButtonsOptions {
  style?: Record<string, string | number>;
  createOrder: () => Promise<string>;
  onApprove: (data: { orderID: string }, actions: PayPalButtonsActions) => Promise<void>;
  onCancel?: () => void;
  onError?: (error: unknown) => void;
}
export interface PayPalButtonsInstance { render: (container: HTMLElement) => Promise<void>; close: () => Promise<void> }
export interface PayPalNamespace { Buttons: (options: PayPalButtonsOptions) => PayPalButtonsInstance }

declare global { interface Window { paypal?: PayPalNamespace } }

let loading: Promise<PayPalNamespace> | null = null;
let loadedFor = '';

export function loadPayPal(clientId: string, currency: string): Promise<PayPalNamespace> {
  const key = clientId + '|' + currency;
  if (loading && loadedFor === key) return loading;
  document.querySelector('script[data-paypal-sdk]')?.remove();
  delete window.paypal;
  loadedFor = key;
  loading = new Promise<PayPalNamespace>((resolve, reject) => {
    const script = document.createElement('script');
    const params = new URLSearchParams({ 'client-id': clientId, currency, intent: 'capture', components: 'buttons', 'disable-funding': 'paylater,venmo' });
    script.src = 'https://www.paypal.com/sdk/js?' + params.toString();
    script.async = true;
    script.dataset.paypalSdk = 'true';
    script.onload = () => window.paypal ? resolve(window.paypal) : reject(new Error('El SDK de PayPal no se inicializó.'));
    script.onerror = () => reject(new Error('No se pudo cargar PayPal.'));
    document.head.appendChild(script);
  }).catch(error => { loading = null; throw error; });
  return loading;
}
