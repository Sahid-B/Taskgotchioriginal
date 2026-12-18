import { FormEvent, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { api, Session, setSession } from '../api/client';
import { Avatar, DEFAULT_AVATAR } from '../avatar/avatar';
import { CharacterCreator } from '../avatar/CharacterCreator';
import './auth.css';

type Field = 'username' | 'email' | 'password';
type FieldErrors = Partial<Record<Field, string>>;
function apiErrors(error: unknown): string[] {
  if (!axios.isAxiosError(error)) return [error instanceof Error ? error.message : 'No se pudo iniciar la sesión. Inténtalo de nuevo.'];
  if (!error.response) return ['No se pudo conectar con el servidor. Comprueba tu conexión e inténtalo de nuevo.'];
  const data = error.response.data as { message?: unknown; errors?: unknown } | undefined;
  const details = Array.isArray(data?.errors) ? data.errors.filter((item): item is string => typeof item === 'string' && !!item.trim()) : [];
  const message = typeof data?.message === 'string' ? data.message : '';
  const specific: Record<number, string> = {
    401: 'El usuario, correo o contraseña no son correctos.',
    409: 'Ese nombre de usuario o correo ya está registrado. Prueba con otro o inicia sesión.',
    429: 'Demasiados intentos. Espera un momento antes de volver a intentarlo.',
  };
  return [...new Set([specific[error.response.status] || (!details.length && message) || (!details.length ? 'No se pudo completar la solicitud. Inténtalo de nuevo.' : ''), ...details, ...(message && (details.length || specific[error.response.status]) ? [message] : [])].filter(Boolean))];
}
interface OAuthProvider { id: 'google' | 'github'; name: string; enabled: boolean; authorizationUrl: string | null }
const FALLBACK_PROVIDERS: OAuthProvider[] = [
  { id: 'google', name: 'Google', enabled: false, authorizationUrl: null },
  { id: 'github', name: 'GitHub', enabled: false, authorizationUrl: null },
];
// Un código OAuth solo vale una vez; en modo estricto React monta dos veces y no debe canjearse dos veces.
const exchangedCodes = new Set<string>();

function ProviderLogo({ id }: { id: OAuthProvider['id'] }) {
  return id === 'google'
    ? <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z"/><path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-5 2.3-8.2 2.3-6.2 0-11.5-4.1-13.4-9.8l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>
    : <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 0a8 8 0 0 0-2.5 15.6c.4.1.5-.2.5-.4v-1.4c-2.2.5-2.7-1-2.7-1-.4-.9-.9-1.2-.9-1.2-.7-.5.1-.5.1-.5.8.1 1.2.8 1.2.8.7 1.2 1.9.9 2.3.7.1-.5.3-.9.5-1.1-1.8-.2-3.6-.9-3.6-4 0-.9.3-1.6.8-2.1-.1-.2-.4-1 .1-2.1 0 0 .7-.2 2.2.8a7.5 7.5 0 0 1 4 0c1.5-1 2.2-.8 2.2-.8.4 1.1.2 1.9.1 2.1.5.6.8 1.3.8 2.1 0 3.1-1.9 3.8-3.6 4 .3.3.6.8.6 1.5v2.2c0 .2.1.5.6.4A8 8 0 0 0 8 0Z"/></svg>;
}

export default function AuthScreen() {
  const [register, setRegister] = useState(false);
  const [values, setValues] = useState({ username: '', email: '', password: '' });
  const [invalid, setInvalid] = useState<FieldErrors>({});
  const [errors, setErrors] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<'account' | 'character'>('account');
  const [avatar, setAvatar] = useState<Avatar>(DEFAULT_AVATAR);
  const submitting = useRef(false);
  const form = useRef<HTMLFormElement>(null);
  const [providers, setProviders] = useState<OAuthProvider[]>(FALLBACK_PROVIDERS);
  useEffect(() => {
    let active = true;
    api.get<OAuthProvider[]>('/auth/oauth/providers').then(response => { if (active && Array.isArray(response.data)) setProviders(response.data); }).catch(() => undefined);
    // Vuelta desde Google o GitHub: ?oauth_code=... se canjea por la sesión; ?oauth_error=... se muestra.
    const params = new URLSearchParams(window.location.search);
    const code = params.get('oauth_code'), failure = params.get('oauth_error');
    if (code || failure) window.history.replaceState(null, '', window.location.pathname + window.location.hash);
    if (failure) setErrors([failure]);
    if (code && !exchangedCodes.has(code)) {
      exchangedCodes.add(code);
      submitting.current = true; setLoading(true);
      api.post<Session>('/auth/oauth/exchange', { code })
        .then(response => setSession(response.data))
        .catch(error => { if (active) setErrors(apiErrors(error)); })
        .finally(() => { submitting.current = false; if (active) setLoading(false); });
    }
    return () => { active = false; };
  }, []);
  function switchMode(next: boolean) {
    setRegister(next); setInvalid({}); setErrors([]); setStep('account');
    setValues(value => ({ ...value, password: '' }));
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const next: FieldErrors = {};
    const username = values.username.trim();
    const email = values.email.trim();
    if (!username) next.username = register ? 'Escribe un nombre de usuario.' : 'Escribe tu usuario o correo electrónico.';
    else if (register && (username.length < 3 || username.length > 50)) next.username = 'El usuario debe tener entre 3 y 50 caracteres.';
    if (register && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) next.email = 'Escribe un correo electrónico válido.';
    if (!values.password) next.password = 'Escribe tu contraseña.';
    else if (register && values.password.length < 6) next.password = 'La contraseña debe tener al menos 6 caracteres.';
    setInvalid(next); setErrors([]);
    const first = Object.keys(next)[0];
    if (first) { setStep('account'); form.current?.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus(); return; }
    if (register && step === 'account') { setStep('character'); return; }
    submitting.current = true; setLoading(true);
    try {
      const response = await api.post<Session>(register ? '/auth/register' : '/auth/login', {
        username, password: values.password, ...(register ? { email, avatar } : {}),
      });
      setSession(response.data);
    } catch (error) { setErrors(apiErrors(error)); }
    finally { submitting.current = false; setLoading(false); }
  }
  function input(field: Field, label: string, type: string, autocomplete: string) {
    return <div className="auth-field"><label htmlFor={`auth-${field}`}>{label}</label>
      <input id={`auth-${field}`} name={field} type={type} autoComplete={autocomplete} required
        value={values[field]} disabled={loading} aria-invalid={!!invalid[field]}
        aria-describedby={invalid[field] ? `auth-${field}-error` : field === 'password' && register ? 'auth-password-help' : undefined}
        minLength={register ? field === 'username' ? 3 : field === 'password' ? 6 : undefined : undefined}
        maxLength={register && field === 'username' ? 50 : undefined}
        autoCapitalize="none" spellCheck={false}
        onChange={event => { setValues({ ...values, [field]: event.target.value }); setInvalid(previous => ({ ...previous, [field]: undefined })); setErrors([]); }}/>
      {invalid[field] && <p className="auth-field-error" id={`auth-${field}-error`}>{invalid[field]}</p>}
      {field === 'password' && register && !invalid.password && <p className="auth-help" id="auth-password-help">Al menos 6 caracteres.</p>}
    </div>;
  }
  return <main className="auth-page">
    <section className="auth-story" aria-label="Bienvenido a taskgotchi">
      <a className="auth-brand" href="#"> <img src="/logo-mascot.png" width="52" height="52" alt=""/>taskgotchi<span>.</span></a>
      <div className="auth-story-copy"><span className="auth-eyebrow">PEQUEÑOS PASOS, GRANDES AVENTURAS</span><h1>Crece a tu ritmo.<br/>Tu Gotchi va contigo.</h1><p>Convierte tus pendientes en misiones, construye hábitos y cuida a tu compañero mientras avanzas.</p><div className="auth-mascot"><img src="/logo-mascot.png" width="180" height="180" alt="Tu compañero Gotchi"/></div></div>
      <p className="auth-story-footer">Cada misión cuenta. Cada día es un nuevo comienzo.</p>
    </section>
    <section className="auth-panel" aria-labelledby="auth-title">
      <div className="auth-card">
        <div className="auth-toggle" aria-label="Opciones de acceso">{[false, true].map(mode => <button key={String(mode)} type="button" aria-pressed={register === mode} disabled={loading} className={register === mode ? 'active' : ''} onClick={() => switchMode(mode)}>{mode ? 'Crear cuenta' : 'Iniciar sesión'}</button>)}</div>
        {register && <p className="auth-steps" aria-label={`Paso ${step === 'account' ? 1 : 2} de 2`}><span className={step === 'account' ? 'active' : 'done'}>1 · Cuenta</span><span className={step === 'character' ? 'active' : ''}>2 · Personaje</span></p>}
        <h2 id="auth-title">{!register ? 'Qué bueno verte de nuevo' : step === 'account' ? 'Tu aventura empieza aquí' : 'Crea a tu personaje'}</h2>
        <p className="auth-intro">{!register ? 'Entra a tu espacio y continúa donde lo dejaste.' : step === 'account' ? 'Crea tu cuenta y da el primer paso con tu Gotchi.' : 'Elige quién acompañará a tu Gotchi y dale tu estilo. Podrás cambiarlo después.'}</p>
        <form ref={form} onSubmit={submit} noValidate aria-busy={loading}>
          {errors.length > 0 && <div className="auth-errors" role="alert"><ul>{errors.map(message => <li key={message}>{message}</li>)}</ul></div>}
          {register && step === 'character' ? <>
            <CharacterCreator value={avatar} onChange={setAvatar} disabled={loading}/>
            <button className="auth-back" type="button" disabled={loading} onClick={() => { setStep('account'); setErrors([]); }}>← Volver a mis datos</button>
          </> : <>
            {input('username', register ? 'Nombre de usuario' : 'Usuario o correo electrónico', 'text', 'username')}
            {register && input('email', 'Correo electrónico', 'email', 'email')}
            {input('password', 'Contraseña', 'password', register ? 'new-password' : 'current-password')}
          </>}
          <button className="auth-submit" type="submit" disabled={loading}>{loading ? 'Un momento…' : !register ? 'Entrar a mi mundo' : step === 'account' ? 'Siguiente: mi personaje' : 'Crear mi cuenta'}<span aria-hidden="true">→</span></button>
          {!(register && step === 'character') && <div className="auth-oauth">
            <p className="auth-divider"><span>o continúa con</span></p>
            <div className="auth-oauth-buttons">{providers.map(provider => provider.enabled && provider.authorizationUrl
              ? <a key={provider.id} className={'auth-oauth-button ' + provider.id} href={provider.authorizationUrl} aria-disabled={loading} onClick={event => { if (loading) event.preventDefault(); }}><ProviderLogo id={provider.id}/>{provider.name}</a>
              : <button key={provider.id} type="button" className={'auth-oauth-button ' + provider.id} disabled title={`Falta configurar ${provider.id.toUpperCase()}_CLIENT_ID y ${provider.id.toUpperCase()}_CLIENT_SECRET en el backend`}><ProviderLogo id={provider.id}/>{provider.name}</button>)}
            </div>
            {providers.some(provider => !provider.enabled) && <p className="auth-help auth-oauth-help">Los botones desactivados aún no tienen credenciales en el servidor.</p>}
          </div>}
          <p className="auth-status" role="status">{loading ? register ? 'Creando tu cuenta…' : 'Iniciando sesión…' : ''}</p>
        </form>
        <p className="auth-bottom">Una misión a la vez. Un poco más cerca de tus metas.</p>
      </div>
    </section>
  </main>;
}
