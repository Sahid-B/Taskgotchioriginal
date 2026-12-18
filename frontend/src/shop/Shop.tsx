import { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { api, SessionUser, updateSessionUser } from '../api/client';
import { avatarOf } from '../avatar/avatar';
import { CharacterPreview } from '../avatar/CharacterCreator';
import { loadPayPal } from './paypal';
import './shop.css';

type Slot = 'SHIRT' | 'PANTS' | 'HAT' | 'COSTUME';
interface Pack { id: string; price: number; taskcoins: number }
interface Item { id: string; name: string; description: string; slot: Slot; price: number; owned: boolean; equipped: boolean }
interface ShopState { taskcoins: number; currency: string; paypalClientId: string | null; packs: Pack[]; items: Item[] }
type Notice = { kind: 'ok' | 'error' | 'info'; text: string } | null;

const SLOT_LABEL: Record<Slot, string> = { SHIRT: 'Camiseta', PANTS: 'Pantalón', HAT: 'Gorra', COSTUME: 'Disfraz' };

function messageOf(error: unknown, fallback: string) {
  if (axios.isAxiosError(error)) {
    if (!error.response) return 'No se pudo conectar con el servidor. Comprueba que el backend esté encendido.';
    const data = error.response.data as { message?: string } | undefined;
    if (data?.message) return data.message;
  }
  return fallback;
}
function isDeclined(error: unknown) {
  return axios.isAxiosError(error) && error.response?.status === 422
    && (error.response.data as { errors?: string[] } | undefined)?.errors?.includes('INSTRUMENT_DECLINED');
}
const money = (value: number, currency: string) => new Intl.NumberFormat('es-EC', { style: 'currency', currency }).format(value);

function Coin({ size = 16 }: { size?: number }) {
  return <svg className="taskcoin" width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
    <path d="M5 1h6v1h2v2h1v2h1v4h-1v2h-1v2h-2v1H5v-1H3v-2H2v-2H1V6h1V4h1V2h2Z" fill="#b8862b"/>
    <path d="M5 2h6v1h2v2h1v6h-1v2h-2v1H5v-1H3v-2H2V5h1V3h2Z" fill="#f2c94c"/>
    <path d="M7 4h2v1h2v2H9v2h2v2H9v1H7v-1H5V9h2V7H5V5h2Z" fill="#b8862b"/>
  </svg>;
}

/** Botones de PayPal para el paquete elegido. Se vuelven a dibujar si cambia el paquete. */
function PayPalCheckout({ clientId, currency, packId, onPaid, onNotice }: {
  clientId: string; currency: string; packId: string; onPaid: (credited: number) => void; onNotice: (notice: Notice) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const callbacks = useRef({ onPaid, onNotice });
  callbacks.current = { onPaid, onNotice };
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  useEffect(() => {
    let closed = false;
    let buttons: { close: () => Promise<void> } | null = null;
    setStatus('loading');
    loadPayPal(clientId, currency).then(paypal => {
      if (closed || !box.current) return;
      box.current.innerHTML = '';
      const instance = paypal.Buttons({
        style: { layout: 'vertical', shape: 'rect', color: 'gold', label: 'pay', height: 42 },
        createOrder: async () => {
          callbacks.current.onNotice(null);
          try { return (await api.post<{ orderId: string }>('/shop/payments', { packId })).data.orderId; }
          catch (error) { callbacks.current.onNotice({ kind: 'error', text: messageOf(error, 'No se pudo iniciar el pago.') }); throw error; }
        },
        onApprove: async (data, actions) => {
          try {
            const result = await api.post<{ credited: number; taskcoins: number }>(`/shop/payments/${encodeURIComponent(data.orderID)}/capture`);
            callbacks.current.onPaid(result.data.credited);
          } catch (error) {
            if (isDeclined(error)) { callbacks.current.onNotice({ kind: 'error', text: 'PayPal rechazó ese método de pago. Elige otro.' }); return actions.restart(); }
            callbacks.current.onNotice({ kind: 'error', text: messageOf(error, 'PayPal aprobó el pago, pero no pudimos confirmarlo. Recarga la tienda en un momento.') });
          }
        },
        onCancel: () => callbacks.current.onNotice({ kind: 'info', text: 'Cancelaste el pago. No se cobró nada.' }),
        onError: () => callbacks.current.onNotice({ kind: 'error', text: 'PayPal no pudo completar el pago. Inténtalo de nuevo.' }),
      });
      buttons = instance;
      instance.render(box.current).then(() => { if (!closed) setStatus('ready'); }).catch(() => { if (!closed) setStatus('error'); });
    }).catch(() => { if (!closed) setStatus('error'); });
    return () => { closed = true; void buttons?.close().catch(() => undefined); };
  }, [clientId, currency, packId]);
  return <div className="paypal-area">
    {status === 'loading' && <p className="store-muted">Cargando PayPal…</p>}
    {status === 'error' && <p className="store-notice error">No se pudo cargar PayPal. Revisa tu conexión a internet y recarga la página.</p>}
    <div ref={box} className="paypal-buttons"/>
  </div>;
}

export function Shop({ user }: { user: SessionUser }) {
  const [shop, setShop] = useState<ShopState | null>(null);
  const [packId, setPackId] = useState('PACK_400');
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [loadError, setLoadError] = useState('');

  /** Tras un cambio, actualiza también la sesión para que el personaje del mundo lleve la ropa nueva. */
  const syncUser = useCallback(async () => {
    try { const me = await api.get<SessionUser>('/users/me'); updateSessionUser({ ...user, ...me.data }); } catch { /* La tienda ya muestra el estado correcto. */ }
  }, [user]);
  const load = useCallback(async () => {
    try { setShop((await api.get<ShopState>('/shop')).data); setLoadError(''); }
    catch (error) { setLoadError(messageOf(error, 'No se pudo abrir la tienda.')); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function act(key: string, request: () => Promise<{ data: ShopState }>, success: string) {
    setBusy(key); setNotice(null);
    try { setShop((await request()).data); setNotice({ kind: 'ok', text: success }); void syncUser(); }
    catch (error) { setNotice({ kind: 'error', text: messageOf(error, 'No se pudo completar la acción.') }); }
    finally { setBusy(null); }
  }

  if (loadError) return <div className="error-banner" role="alert">{loadError}<button onClick={() => { void load(); }}>Reintentar</button></div>;
  if (!shop) return <div className="loading">Abriendo la tienda…</div>;

  const pack = shop.packs.find(p => p.id === packId) ?? shop.packs[0];
  const base = avatarOf(user);
  const slotOf = (id: string) => shop.items.find(item => item.id === id)?.slot;
  // Vista previa: la prenda sobre la ropa actual (sin el disfraz, que la taparía).
  const preview = (item: Item) => ({ ...base, items: [...(base.items ?? []).filter(id => slotOf(id) !== item.slot && (item.slot === 'COSTUME' || slotOf(id) !== 'COSTUME')), item.id] });

  return <div className="store">
    <section className="store-card store-wallet" aria-labelledby="store-coins-title">
      <div className="store-wallet-head">
        <div><span className="store-overline">TU SALDO</span><h2 id="store-coins-title"><Coin size={26}/><b>{shop.taskcoins}</b> TaskCoins</h2></div>
        <span className="sandbox-badge" title="Pagos de prueba: no se cobra dinero real">PayPal sandbox · dinero de prueba</span>
      </div>
      <p className="store-muted">Elige un paquete y paga con PayPal. Usa una cuenta <b>personal</b> de sandbox para aprobar el pago.</p>
      <div className="pack-grid" role="radiogroup" aria-label="Paquetes de TaskCoins">
        {shop.packs.map(p => <button key={p.id} type="button" role="radio" aria-checked={p.id === pack.id} className={'pack' + (p.id === pack.id ? ' selected' : '')} onClick={() => { setPackId(p.id); setNotice(null); }}>
          <span className="pack-coins"><Coin size={18}/>{p.taskcoins}</span><span className="pack-price">{money(p.price, shop.currency)}</span>
        </button>)}
      </div>
      {notice && <p className={'store-notice ' + notice.kind} role={notice.kind === 'error' ? 'alert' : 'status'}>{notice.text}</p>}
      {shop.paypalClientId
        ? <PayPalCheckout clientId={shop.paypalClientId} currency={shop.currency} packId={pack.id} onNotice={setNotice}
            onPaid={credited => { setNotice({ kind: 'ok', text: credited ? `¡Pago recibido! +${credited} TaskCoins.` : 'Ese pago ya estaba acreditado.' }); void load(); void syncUser(); }}/>
        : <p className="store-notice info">PayPal no está configurado en el servidor. Añade PAYPAL_CLIENT_ID y PAYPAL_CLIENT_SECRET al archivo .env y reinicia el backend.</p>}
    </section>

    <section className="store-card" aria-labelledby="store-items-title">
      <div className="store-items-head"><div><span className="store-overline">ARMARIO</span><h2 id="store-items-title">Ropa para tu personaje</h2></div><p className="store-muted">Una prenda por parte del cuerpo. El disfraz cubre la ropa: si te pones otra prenda, se quita.</p></div>
      <div className="item-grid">
        {shop.items.map(item => {
          const affordable = shop.taskcoins >= item.price;
          return <article key={item.id} className={'store-item' + (item.equipped ? ' equipped' : '')}>
            <div className="store-item-stage"><CharacterPreview avatar={preview(item)} size={.7}/>{item.equipped && <span className="worn-badge">Puesto</span>}</div>
            <div className="store-item-body">
              <span className="store-overline">{SLOT_LABEL[item.slot]}</span>
              <h3>{item.name}</h3>
              <p>{item.description}</p>
              {!item.owned
                ? <button className="primary" disabled={!!busy || !affordable} title={affordable ? undefined : 'Te faltan ' + (item.price - shop.taskcoins) + ' TaskCoins'}
                    onClick={() => act(item.id, () => api.post(`/shop/items/${item.id}/purchase`), `¡Compraste ${item.name}!`)}>
                    {busy === item.id ? 'Comprando…' : <>Comprar · <Coin size={13}/>{item.price}</>}</button>
                : item.equipped
                  ? <button className="secondary" disabled={!!busy} onClick={() => act(item.id, () => api.delete(`/shop/items/${item.id}/equip`), `Te quitaste ${item.name}.`)}>{busy === item.id ? 'Un momento…' : 'Quitármelo'}</button>
                  : <button className="primary" disabled={!!busy} onClick={() => act(item.id, () => api.put(`/shop/items/${item.id}/equip`), `Ahora llevas ${item.name}.`)}>{busy === item.id ? 'Un momento…' : 'Ponérmelo'}</button>}
            </div>
          </article>;
        })}
      </div>
    </section>
  </div>;
}
