export type LiveState = 'connecting' | 'connected' | 'reconnecting' | 'offline';
export interface LiveEvent { userId: number; type: string; details: Record<string, unknown>; at: string }

/** Parser incremental: conserva líneas y UTF-8 partidos entre paquetes. */
export function createSseParser(onFrame: (event: string, data: string) => void, onHeartbeat: () => void) {
  let line = '', event = '', data: string[] = [], skipLf = false;
  function consume() {
    if (!line) {
      if (data.length) onFrame(event || 'message', data.join('\n'));
      event = ''; data = [];
    } else if (line.startsWith(':')) onHeartbeat();
    else {
      const colon = line.indexOf(':');
      const field = colon < 0 ? line : line.slice(0, colon);
      let value = colon < 0 ? '' : line.slice(colon + 1);
      if (value.startsWith(' ')) value = value.slice(1);
      if (field === 'event') event = value;
      if (field === 'data') data.push(value);
    }
    line = '';
  }
  return (chunk: string) => {
    for (const char of chunk) {
      if (skipLf && char === '\n') { skipLf = false; continue; }
      skipLf = false;
      if (char === '\r' || char === '\n') { consume(); skipLf = char === '\r'; }
      else line += char;
      // Un frame incorrecto no debe acumular memoria indefinidamente.
      if (line.length + data.reduce((n, item) => n + item.length, 0) > 262144) throw new Error('Frame SSE demasiado grande');
    }
  };
}

export function tokenExpiresAt(token: string): number | undefined {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const claims = JSON.parse(atob(part));
    return typeof claims.exp === 'number' && Number.isFinite(claims.exp) ? claims.exp * 1000 : undefined;
  } catch { return undefined; }
}

export function reconnectDelay(failures: number, random = Math.random()): number {
  return Math.min(30000, 1000 * 2 ** Math.min(failures, 5) * (0.8 + random * 0.4));
}

interface LiveOptions {
  url: string; token: string; userId: number;
  isCurrent: () => boolean;
  onEvent: (event: LiveEvent) => void;
  onConnected: () => void;
  onState: (state: LiveState) => void;
  onUnauthorized: () => void;
  fetcher?: typeof fetch;
  network?: EventTarget;
  expiresAt?: number;
}

/** Una conexión por montaje. fetch permite Authorization, a diferencia de EventSource. */
export function connectLiveEvents(options: LiveOptions): () => void {
  const fetcher = options.fetcher ?? fetch;
  const network = options.network ?? (typeof window === 'undefined' ? undefined : window);
  let stopped = false, suspended = false, offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  let controller: AbortController | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined, idle: ReturnType<typeof setTimeout> | undefined;
  let expiry: ReturnType<typeof setTimeout> | undefined, failures = 0;
  const expiresAt = options.expiresAt ?? tokenExpiresAt(options.token);
  const current = () => !stopped && options.isCurrent();
  function expire() { if (current()) options.onUnauthorized(); stop(); }
  function armExpiry() {
    clearTimeout(expiry);
    if (expiresAt === undefined) return;
    const remaining = expiresAt - Date.now();
    if (remaining <= 0) { expire(); return; }
    expiry = setTimeout(armExpiry, Math.min(remaining, 2147483647));
  }
  function stop() {
    stopped = true;
    clearTimeout(retry); clearTimeout(idle); clearTimeout(expiry);
    controller?.abort();
    network?.removeEventListener('online', online);
    network?.removeEventListener('offline', wentOffline);
    network?.removeEventListener('pagehide', hide);
    network?.removeEventListener('pageshow', show);
  }
  function hide() { suspended = true; clearTimeout(retry); controller?.abort(); }
  function show() {
    if (!current() || !suspended) return;
    suspended = false; armExpiry();
    if (typeof navigator !== 'undefined' && navigator.onLine === false) wentOffline();
    else online();
  }
  function wentOffline() {
    offline = true; clearTimeout(retry); controller?.abort();
    if (current()) options.onState('offline');
  }
  function online() {
    offline = false; clearTimeout(retry);
    if (current() && !controller) void connect();
  }
  async function connect() {
    if (!current() || suspended || controller) return;
    if (offline) { options.onState('offline'); return; }
    const attempt = new AbortController(); controller = attempt;
    const opened = Date.now(); let connected = false;
    const touch = () => { clearTimeout(idle); idle = setTimeout(() => attempt.abort(), 45000); };
    const ready = () => {
      if (!current() || connected) return;
      connected = true; options.onState('connected');
      // El bus no reproduce eventos perdidos: sincronizar también al reconectar.
      options.onConnected();
    };
    options.onState(failures ? 'reconnecting' : 'connecting'); touch();
    try {
      const response = await fetcher(options.url, {
        headers: { Accept: 'text/event-stream', Authorization: `Bearer ${options.token}` },
        signal: attempt.signal, cache: 'no-store', credentials: 'omit', redirect: 'error',
      });
      if (!current()) return;
      if (response.status === 401 || response.status === 403) { expire(); return; }
      if (!response.ok || !response.body || !response.headers.get('Content-Type')?.includes('text/event-stream')) throw new Error('Canal no disponible');
      const parse = createSseParser((type, data) => {
        ready();
        try {
          const event = JSON.parse(data) as LiveEvent;
          if (current() && event.userId === options.userId && event.type === type
            && /^(TASK_|HABIT_|PET_|REWARD_|BOSS_|KITCHEN_)/.test(type)) options.onEvent(event);
        } catch { /* Ignorar frames inválidos; nunca registrar cuerpos ni JWT. */ }
      }, ready);
      const reader = response.body.getReader(), decoder = new TextDecoder();
      try {
        while (current()) {
          const chunk = await reader.read();
          if (chunk.done) break;
          touch(); parse(decoder.decode(chunk.value, { stream: true }));
        }
      } finally { await reader.cancel().catch(() => undefined); reader.releaseLock(); }
    } catch { /* Fallo de red, cierre o timeout: el estado y backoff comunican la desconexión. */ }
    finally {
      attempt.abort(); clearTimeout(idle);
      if (controller === attempt) controller = undefined;
      if (current() && !suspended) {
        if (offline) options.onState('offline');
        else {
          if (connected && Date.now() - opened >= 30000) failures = 0;
          options.onState('reconnecting');
          retry = setTimeout(() => void connect(), reconnectDelay(failures++));
        }
      }
    }
  }
  network?.addEventListener('online', online); network?.addEventListener('offline', wentOffline);
  network?.addEventListener('pagehide', hide); network?.addEventListener('pageshow', show);
  armExpiry();
  if (current()) void connect();
  return stop;
}
