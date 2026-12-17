import React, { useEffect, useRef, useState } from 'react';
import { Pet, Task } from './types';
import { Avatar, DEFAULT_AVATAR, drawCharacter } from './avatar/avatar';
import { PixelIcon } from './minigames/PixelIcon';
import { WORLDS, unlockedWorlds, World } from './worlds';
import { drawStations } from './stations';
import './game.css';

type Props = {
  pet: Pet; avatar?: Avatar; task?: Task; onCustomize?: () => void; busy: boolean; celebrate: boolean;
  onMissions: () => void; onCreate: () => void; onBosses: () => void;
  onCare: (kind: 'feed' | 'play' | 'rest') => void; onComplete: (task: Task) => void;
};
const W = 960, H = 510, FLOOR = 410;
const WORLD_KEY = 'taskgotchi.world';
const locations = [
  { x: 105, label: 'COCINA', key: 'feed', hint: 'Entrar a la cocina' },
  { x: 285, label: 'MISIONES', key: 'missions', hint: 'Abrir tus misiones' },
  { x: 475, label: 'TALLER', key: 'create', hint: 'Crear una nueva misión' },
  { x: 660, label: 'FOGATA', key: 'rest', hint: 'Descansar · +40 energía' },
  { x: 855, label: 'PORTAL', key: 'bosses', hint: 'Ver los jefes finales' }
];
export function GameWorld(props: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef(props);
  latest.current = props;
  const keys = useRef(new Set<string>());
  const player = useRef({ x: 480, y: FLOOR, vy: 0, facing: 1, petX: 440, land: 0, wasAir: false, dust: 0 });
  const near = useRef(2);
  const level = Math.floor(props.pet.xp / 100) + 1;
  const unlocked = unlockedWorlds(level);
  const [worldId, setWorldId] = useState(() => localStorage.getItem(WORLD_KEY) ?? 'forest');
  const world = unlocked.find(w => w.id === worldId) ?? unlocked[unlocked.length - 1];
  const worldRef = useRef<World>(world);
  worldRef.current = world;
  const banner = useRef({ title: '', sub: '', since: -99 });
  const clock = useRef(0);
  const prevLevel = useRef(level);
  function announce(title: string, sub: string) { banner.current = { title, sub, since: clock.current }; }
  function travel(next: World) {
    if (next.id === worldRef.current.id) return;
    setWorldId(next.id); localStorage.setItem(WORLD_KEY, next.id);
    announce(next.name.toUpperCase(), next.tagline); canvas.current?.focus();
  }
  useEffect(() => {
    const fresh = WORLDS.find(w => w.level > prevLevel.current && w.level <= level);
    prevLevel.current = level;
    if (fresh) announce('¡NUEVO MUNDO DESBLOQUEADO!', fresh.name + ' te espera. Viaja desde la barra de mundos.');
  }, [level]);
  function interact(index = near.current) {
    const p = latest.current;
    if (p.busy) return;
    const key = locations[index]?.key;
    if (key === 'missions') p.onMissions();
    else if (key === 'create') p.onCreate();
    else if (key === 'bosses') p.onBosses();
    else if (key === 'feed') p.onCare('feed');
    else if (key === 'rest') p.onCare('rest');
  }
  useEffect(() => {
    const el = canvas.current!;
    const screen = el.getContext('2d')!;
    // La escena se pinta a media resolución y se amplía sin suavizado: todo queda en la misma rejilla
    // de pixel art que el personaje (1 píxel = 2x2). El texto se dibuja después, nítido, en la pantalla.
    const low = document.createElement('canvas'); low.width = W / 2; low.height = H / 2;
    const ctx = low.getContext('2d')!; ctx.scale(.5, .5);
    const texts: (() => void)[] = [];
    // Capa de objetos (mid/front) que recibe el mismo contorno oscuro que el personaje, en una pasada de GPU:
    // la capa se dibuja desplazada 1 píxel en 4 direcciones, se tiñe de oscuro y encima va la capa original.
    const layer = document.createElement('canvas'); layer.width = W / 2; layer.height = H / 2;
    const lctx = layer.getContext('2d')!;
    const edge = document.createElement('canvas'); edge.width = W / 2; edge.height = H / 2;
    const ectx = edge.getContext('2d')!;
    let frame = 0, previous = 0, elapsed = 0;
    function keydown(e: KeyboardEvent) {
      if (document.activeElement !== el) return;
      const key = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', 'arrowup', 'a', 'd', 'w', ' ', 'e'].includes(key)) e.preventDefault();
      if (key === 'e' && !e.repeat) interact();
      if ([' ', 'w', 'arrowup'].includes(key) && player.current.y >= FLOOR) player.current.vy = -340;
      keys.current.add(key);
    }
    function keyup(e: KeyboardEvent) { keys.current.delete(e.key.toLowerCase()); }
    function blur() { keys.current.clear(); }
    window.addEventListener('keydown', keydown);
    window.addEventListener('keyup', keyup);
    window.addEventListener('blur', blur);
    const snap = (v: number) => Math.round(v / 2) * 2;
    const rectOn = (c: CanvasRenderingContext2D) => (x: number, y: number, w: number, h: number, color: string) => { // ajustado a la rejilla de 2 px
      const x0 = snap(x), y0 = snap(y);
      c.fillStyle = color; c.fillRect(x0, y0, Math.max(2, snap(x + w) - x0), Math.max(2, snap(y + h) - y0));
    };
    const rect = rectOn(ctx), lrect = rectOn(lctx);
    function outlined(paint: ((d: { ctx: CanvasRenderingContext2D; t: number; rect: typeof rect }) => void) | undefined) {
      if (!paint) return;
      lctx.setTransform(1, 0, 0, 1, 0, 0); lctx.clearRect(0, 0, W / 2, H / 2); lctx.setTransform(.5, 0, 0, .5, 0, 0);
      paint({ ctx: lctx, t: elapsed, rect: lrect });
      ectx.globalCompositeOperation = 'source-over'; ectx.clearRect(0, 0, W / 2, H / 2);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) ectx.drawImage(layer, dx, dy);
      ectx.globalCompositeOperation = 'source-in'; ectx.fillStyle = '#1c1b29'; ectx.fillRect(0, 0, W / 2, H / 2);
      ectx.globalCompositeOperation = 'source-over'; ectx.drawImage(layer, 0, 0);
      ctx.drawImage(edge, 0, 0, W, H);
    }
    function text(value: string, x: number, y: number, size = 11, color = '#f4e5bb') {
      const m = ctx.getTransform(), a = ctx.globalAlpha;
      texts.push(() => {
        screen.setTransform(m.a * 2, m.b * 2, m.c * 2, m.d * 2, m.e * 2, m.f * 2); screen.globalAlpha = a;
        screen.font = 'bold ' + size + 'px monospace'; screen.fillStyle = color; screen.textAlign = 'center'; screen.fillText(value, x, y);
      });
    }
    function sprite(x: number, y: number, walking: boolean, direction: number) {
      const lift = Math.min(1, (FLOOR - y) / 80), w = Math.round(24 - lift * 12); // sombra que se encoge al saltar
      rect(x - w / 2, FLOOR - 2, w, 4, '#0d252755');
      drawCharacter(ctx, x, y, latest.current.avatar ?? DEFAULT_AVATAR, direction, 0, 1, { time: elapsed, walking, airborne: y < FLOOR, land: player.current.land, vy: player.current.vy });
    }
    // Polvo que levantan los pies: pequeñas partículas que suben y se desvanecen.
    const dust: { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number }[] = [];
    function puff(x: number, n: number, spread: number) {
      for (let i = 0; i < n; i++) dust.push({ x, y: FLOOR - 2, vx: (Math.random() - .5) * spread, vy: -Math.random() * spread * .5 - 8, life: 0, max: .3 + Math.random() * .25, size: 2 + (Math.random() * 3 | 0) });
    }
    function companion(x: number, y: number, hop = 0) {
      ctx.save(); ctx.translate(Math.round(x), Math.round(y));
      rect(-13 + Math.round(-hop / 2), 0, 26 + Math.round(hop), 4, '#0d252744');
      const stage = latest.current.pet.stage, egg = stage === 'EGG';
      const bob = Math.round(Math.sin(elapsed * 3) * 2 + hop);
      ctx.translate(0, bob);
      if (egg) { rect(-9, -24, 18, 22, '#f2e5be'); rect(-6, -28, 12, 28, '#f2e5be'); rect(-4, -17, 6, 6, '#8bb98b'); }
      else {
        const color = stage === 'LEGENDARY' ? '#eac765' : stage === 'ADULT' ? '#75c9a5' : '#8bcd91';
        rect(-12, -26, 24, 22, color); rect(-9, -30, 18, 30, color); rect(-13, -4, 10, 5, '#3c8565'); rect(4, -4, 9, 5, '#3c8565');
        rect(-1, -35, 3, 6, '#78ab68'); rect(1, -38, 8, 4, '#80bb6d');
        if (stage === 'YOUNG' || stage === 'ADULT' || stage === 'LEGENDARY') rect(-7, -37, 7, 4, '#c1df83');
        if (stage === 'LEGENDARY') { text('✦', -17, -33, 15, '#f5d588'); text('✦', 19, -28, 11, '#f5d588'); }
      }
      rect(-6, -17, 3, 4, '#1e4b42'); rect(4, -17, 3, 4, '#1e4b42'); rect(-1, -10, 3, 2, '#4b7158');
      ctx.restore();
    }
    function draw(time: number) {
      const dt = Math.min(.035, previous ? (time - previous) / 1000 : .016); previous = time; elapsed += dt; clock.current = elapsed;
      const world = worldRef.current, d = { ctx, t: elapsed, rect };
      const p = player.current, movingLeft = keys.current.has('a') || keys.current.has('arrowleft'), movingRight = keys.current.has('d') || keys.current.has('arrowright');
      const velocity = (Number(movingRight) - Number(movingLeft)) * 170;
      p.x = Math.max(22, Math.min(W - 22, p.x + velocity * dt)); if (velocity) p.facing = velocity > 0 ? 1 : -1;
      p.vy += 790 * dt; p.y = Math.min(FLOOR, p.y + p.vy * dt); if (p.y === FLOOR) p.vy = 0;
      const airborne = p.y < FLOOR;
      if (p.wasAir && !airborne) { p.land = 1; puff(p.x, 9, 70); } else if (!p.wasAir && airborne) puff(p.x, 4, 40);
      p.wasAir = airborne; p.land = Math.max(0, p.land - dt * 6); p.dust -= dt;
      if (velocity && !airborne && p.dust <= 0) { p.dust = .11; puff(p.x - p.facing * 8, 1, 24); }
      const petGap = p.x - p.facing * 34 - p.petX;
      p.petX += petGap * Math.min(1, dt * 5);
      const petHop = Math.abs(petGap) > 6 ? -Math.abs(Math.sin(elapsed * 11)) * 6 : 0;
      const containerWidth = el.parentElement?.clientWidth || el.clientWidth;
      if (el.clientWidth > containerWidth) {
        const maxOffset = (el.clientWidth - containerWidth) / 2;
        el.style.marginLeft = Math.max(-maxOffset, Math.min(maxOffset, (W / 2 - p.x) * el.clientWidth / W)) + 'px';
      } else { el.style.marginLeft = '0px'; }
      near.current = locations.reduce((best, place, i) => Math.abs(place.x - p.x) < Math.abs(locations[best].x - p.x) ? i : best, 0);
      const close = Math.abs(locations[near.current].x - p.x) < 77;
      world.back(d);
      const [g1, g2, g3] = world.ground, [p1, p2, p3] = world.path;
      rect(0, 360, W, 150, g1); rect(0, 384, W, 126, g2);
      for (let x = 0; x < W; x += 6) { rect(x, 360 - ((x * 7) % 5 < 2 ? 4 : 2), 4, 4, g1); rect(x + 2, 382 - ((x * 3) % 4 < 2 ? 2 : 0), 4, 4, g2); } // borde de hierba
      for (let i = 0; i < 180; i++) { const x = (i * 73 + 11) % W, y = 390 + (i * 29) % 116; rect(x, y, 4, 2, i % 3 ? g1 : g3); }
      // Una senda continua conecta los cinco lugares del mundo, con piedras que tienen luz y sombra.
      rect(0, 411, W, 38, p1); rect(0, 412, W, 4, p2); rect(0, 446, W, 4, p3);
      for (let i = 0; i < 24; i++) { const x = (i * 97) % W, y = 422 + i % 4 * 5; rect(x, y, 8, 4, p3); rect(x, y, 6, 2, p2); }
      outlined(world.mid);
      drawStations(ctx, elapsed, rect, world.id === 'snow');
      locations.forEach((place, i) => {
        const active = close && i === near.current;
        if (active) { rect(place.x - 39, 414, 78, 3, '#e4ce8d'); text('E', place.x, 262 + Math.sin(elapsed * 3) * 3, 15, '#f5d48a'); }
        rect(place.x - 41, 455, 82, 20, world.label[0]); text(place.label, place.x, 469, 10, active ? '#f4d58d' : world.label[1]);
      });
      for (let i = dust.length - 1; i >= 0; i--) {
        const q = dust[i]; q.life += dt; if (q.life >= q.max) { dust.splice(i, 1); continue; }
        q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 30 * dt;
        const k = q.life / q.max, s = q.size + k * 3;
        rect(q.x - s / 2, q.y - s / 2, s, s, world.path[1] + Math.round((1 - k) * 200).toString(16).padStart(2, '0'));
      }
      companion(p.petX, FLOOR - 1, petHop); sprite(snap(p.x), p.y, Boolean(velocity), p.facing);
      outlined(world.front);
      world.fx?.(d);
      const age = elapsed - banner.current.since;
      if (age < 3.2) { // fundido de viaje + cartel del mundo
        if (age < .6) { ctx.fillStyle = 'rgba(5,8,20,' + (1 - age / .6) + ')'; ctx.fillRect(0, 0, W, H); }
        ctx.globalAlpha = Math.min(1, (3.2 - age) / .6); rect(W / 2 - 260, 150, 520, 70, '#0b1222cc');
        text(banner.current.title, W / 2, 182, 20, '#f8d884'); text(banner.current.sub, W / 2, 206, 11, '#dbe1d0'); ctx.globalAlpha = 1;
      }
      if (latest.current.celebrate) {
        for (let i = 0; i < 24; i++) { const angle = i * 2.399, radius = 30 + ((elapsed * 55 + i * 7) % 85); rect(p.x + Math.cos(angle) * radius, p.y - 50 + Math.sin(angle) * radius * .65, 4, 4, ['#f1cf7c', '#b5db9a', '#c8acd7'][i % 3]); }
        text('¡MISIÓN CUMPLIDA!', p.x, p.y - 100, 15, '#f8d884');
      }
      if (close) text(locations[near.current].hint + '  [E]', p.x < 180 ? 190 : p.x > 780 ? 770 : p.x, 498, 11, '#dbe1b6');
      else text('Explora ' + world.name + ' y acércate a un lugar', W / 2, 498, 11, '#b3c7aa');
      screen.setTransform(1, 0, 0, 1, 0, 0); screen.globalAlpha = 1; screen.imageSmoothingEnabled = false;
      screen.drawImage(low, 0, 0, W, H);
      texts.forEach(fn => fn()); texts.length = 0;
      screen.setTransform(1, 0, 0, 1, 0, 0); screen.globalAlpha = 1;
      frame = window.requestAnimationFrame(draw);
    }
    frame = window.requestAnimationFrame(draw);
    return () => { window.cancelAnimationFrame(frame); window.removeEventListener('keydown', keydown); window.removeEventListener('keyup', keyup); window.removeEventListener('blur', blur); keys.current.clear(); };
  }, []);
  function hold(key: string, down: boolean) { if (down) keys.current.add(key); else keys.current.delete(key); canvas.current?.focus(); }
  return <section className="game-world" aria-label="Mundo jugable Taskgotchi">
    <div className="game-titlebar"><span><i/> {world.name.toUpperCase()}</span><span>NIVEL {level} <b>✦ {props.pet.xp} XP</b><b>◉ {props.pet.coins}</b></span></div>
    <nav className="world-travel" aria-label="Viajar entre mundos">{WORLDS.map(w => {
      const open = w.level <= level;
      return <button key={w.id} disabled={!open} aria-pressed={w.id === world.id} className={w.id === world.id ? 'current' : ''} onClick={() => travel(w)} title={open ? w.tagline : 'Se desbloquea en el nivel ' + w.level}>
        <i style={{ background: 'linear-gradient(' + w.ground[1] + ',' + w.path[1] + ')' }}/>{open ? w.name : '🔒 Nivel ' + w.level}</button>;
    })}</nav>
    <div className="canvas-stage"><canvas width={W} height={H} ref={canvas} tabIndex={0} aria-label="Juego 2D. A y D o flechas para moverte, espacio para saltar, E para interactuar." onPointerDown={() => canvas.current?.focus()}/>
      <div className="world-instruction">HAZ CLIC EN EL MUNDO PARA JUGAR</div>
    </div>
    <div className="game-controls"><div className="keyboard-hints"><kbd>A</kbd><kbd>D</kbd><span>Mover</span><kbd>Espacio</kbd><span>Saltar</span><kbd>E</kbd><span>Interactuar</span></div><div className="touch-controls">
      <button aria-label="Mover a la izquierda" onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); hold('a', true); }} onPointerUp={() => hold('a', false)} onPointerCancel={() => hold('a', false)}>◀</button>
      <button aria-label="Mover a la derecha" onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); hold('d', true); }} onPointerUp={() => hold('d', false)} onPointerCancel={() => hold('d', false)}>▶</button>
      <button aria-label="Saltar" onClick={() => { if (player.current.y >= FLOOR) player.current.vy = -340; canvas.current?.focus(); }}>↑</button><button className="interact" onClick={() => interact()}>E · Interactuar</button>
    </div></div>
    <div className="game-panels"><article className="quest-panel"><span className="game-overline">MISIÓN ACTIVA</span><h2>{props.task?.title || 'Tu siguiente aventura te espera'}</h2><p>{props.task?.description || 'Crea una misión que puedas completar en la vida real. Aquí la conviertes en progreso.'}</p><div>{props.task ? <><span className="quest-prize">+{props.task.xpReward} XP <small>+{props.task.coinReward} monedas</small></span><button disabled={props.busy} onClick={() => props.onComplete(props.task!)}>Ya la realicé · entregar ✓</button></> : <button onClick={props.onCreate}>Crear mi primera misión +</button>}</div><small className="real-world-note">Las recompensas se ganan al realizar tus tareas, no por caminar.</small></article>
      <article className="companion-panel"><span className="game-overline">TU COMPAÑERO</span><h2>{props.pet.name}</h2><div className="game-bars">{[['Saciedad', props.pet.hunger], ['Ánimo', props.pet.mood], ['Energía', props.pet.energy]].map(([label, value]) => <label key={label}>{label}<progress max={100} value={Number(value)} aria-label={String(label)}/><b>{value}</b></label>)}</div><div className="game-care"><button disabled={props.busy} onClick={() => props.onCare('feed')}>♧ Cocina</button><button disabled={props.busy} onClick={() => props.onCare('play')}>♟ Jugar</button><button disabled={props.busy} onClick={() => props.onCare('rest')}>☾ Descansar</button></div></article>
    </div>
    <nav className="world-shortcuts" aria-label="Lugares del mundo">{props.onCustomize && <button onClick={props.onCustomize}><PixelIcon name="shirt" size={12}/> Personalizar personaje</button>}<button onClick={props.onMissions}>▤ Tablón de misiones</button><button onClick={props.onCreate}>✎ Taller de misiones</button><button onClick={props.onBosses}>♜ Portal de jefes</button></nav>
  </section>;
}
