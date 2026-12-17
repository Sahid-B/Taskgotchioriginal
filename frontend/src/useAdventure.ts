import { useCallback, useEffect, useRef, useState } from 'react';
import { api, clearSession, getToken } from './api/client';
import { connectLiveEvents, LiveState } from './api/liveEvents';
import { Boss, DashboardOverview, Habit, PageResponse, PetEvent, Productivity, Task } from './types';

interface Filters { page: number; query: string; status: string; analytics: boolean }
interface Adventure extends DashboardOverview {
  tasks: PageResponse<Task>; activeTask?: Task; habits: Habit[]; bosses: Boss[]; events: PetEvent[];
}

/** Todas las invalidaciones son lecturas; las escrituras continúan en sus acciones REST. */
export function useAdventure(token: string, userId: number, filters: Filters) {
  const [data, setData] = useState<Adventure>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [connection, setConnection] = useState<LiveState>('connecting');
  const [revision, setRevision] = useState(0);
  const latest = useRef(filters); latest.current = filters;
  const alive = useRef(false), dirty = useRef(false);
  const pending = useRef<Promise<void>>();
  const controller = useRef<AbortController>();
  const current = useCallback(() => alive.current && getToken() === token, [token]);

  const refresh = useCallback((): Promise<void> => {
    dirty.current = true;
    if (pending.current) return pending.current;
    const run = async () => {
      while (dirty.current && current()) {
        dirty.current = false;
        const selected = latest.current;
        const abort = new AbortController(); controller.current = abort;
        const config = { signal: abort.signal };
        try {
          const [overview, habits, bosses, events, active, tasks, productivity] = await Promise.all([
            api.get<DashboardOverview>('/dashboard/overview', config),
            api.get<Habit[]>('/habits', config), api.get<Boss[]>('/bosses', config),
            api.get<PetEvent[]>('/dashboard/pet-history', config),
            api.get<PageResponse<Task>>('/tasks', { ...config, params: { page: 0, size: 100, status: 'PENDING', sort: 'id,desc' } }),
            api.get<PageResponse<Task>>('/tasks', { ...config, params: { page: selected.page, size: 6, sort: 'id,desc',
              ...(selected.query && { title: selected.query }), ...(selected.status && { status: selected.status }) } }),
            selected.analytics ? api.get<Productivity>('/dashboard/productivity', config) : Promise.resolve(undefined),
          ]);
          if (!current() || abort.signal.aborted) return;
          // No dejar que una consulta anterior reemplace un filtro o sesión nuevos.
          const now = latest.current;
          if (now.page !== selected.page || now.query !== selected.query || now.status !== selected.status || now.analytics !== selected.analytics) { dirty.current = true; continue; }
          if (!current() || abort.signal.aborted) return;
          if (dirty.current) continue;
          setData({ ...overview.data, productivity: productivity?.data ?? overview.data.productivity,
            tasks: tasks.data, activeTask: active.data.content.find(task => task.active),
            habits: habits.data, bosses: bosses.data, events: events.data });
          setError(''); setRevision(value => value + 1);
        } catch {
          if (current() && !abort.signal.aborted) setError('No pudimos actualizar tu aventura. Comprueba la conexión e inténtalo de nuevo.');
        } finally { if (current() && !abort.signal.aborted) setLoading(false); }
      }
    };
    const request = run().finally(() => { if (pending.current === request) pending.current = undefined; });
    pending.current = request;
    return request;
  }, [current]);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; controller.current?.abort(); pending.current = undefined; dirty.current = false; };
  }, [token]);
  useEffect(() => { void refresh(); }, [refresh, filters.page, filters.query, filters.status, filters.analytics]);
  useEffect(() => {
    let debounce: ReturnType<typeof setTimeout> | undefined, trailing: ReturnType<typeof setTimeout> | undefined;
    const invalidate = () => { clearTimeout(debounce); debounce = setTimeout(() => { if (current()) void refresh(); }, 180); };
    const stop = connectLiveEvents({
      url: (import.meta.env.VITE_REACTIVE_API_BASE_URL || '/api/v1/reactive').replace(/\/$/, '') + '/events',
      token, userId, isCurrent: current, onState: setConnection,
      onUnauthorized: () => { if (getToken() === token) clearSession(); },
      onConnected: invalidate,
      onEvent: () => {
        invalidate(); clearTimeout(trailing);
        // La bitácora secundaria se persiste después del commit en otro hilo.
        trailing = setTimeout(() => { if (current()) void refresh(); }, 1200);
      },
    });
    return () => { stop(); clearTimeout(debounce); clearTimeout(trailing); };
  }, [token, userId, refresh, current]);

  return { data, loading, connection, revision, error, setError, refresh };
}
