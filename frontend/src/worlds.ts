// Mundos que se desbloquean con el nivel (nivel = xp / 100 + 1), en pixel art.
// Capas: back (cielo y fondo lejano), mid (objetos sobre el suelo, detrás de los lugares), front (objetos
// delante del jugador) y fx (partículas y brillos). GameWorld contornea mid y front como al personaje; fx va sin contorno.
import { shade } from './avatar/avatar';
import { blit, pixelSprite } from './pixel';

export const W = 960, H = 510;
export type Draw = { ctx: CanvasRenderingContext2D; t: number; rect: (x: number, y: number, w: number, h: number, c: string) => void };
export type World = {
  id: string; name: string; level: number; tagline: string;
  ground: [string, string, string]; path: [string, string, string]; label: [string, string];
  back: (d: Draw) => void; mid?: (d: Draw) => void; front?: (d: Draw) => void; fx?: (d: Draw) => void;
};
// Huecos del suelo entre los cinco lugares, para poner detalles sin tapar nada.
const GAPS = [172, 200, 228, 345, 372, 400, 420, 535, 560, 590, 612, 712, 740, 770, 795];
const SIDES = [14, 48, 82, 230, 262, 700, 735, 905, 940];

const wrap = (v: number, span: number) => ((v % span) + span) % span;
const hexA = (a: number) => Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, '0');
const rgb = (h: string) => { const n = parseInt(h.slice(1, 7), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const mix = (a: string, b: string, k: number) => { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); };

// Degradado en bandas con tramado (dithering) entre bandas, como en el pixel art. Es fijo: se guarda en caché.
const skies = new Map<string, HTMLCanvasElement>();
function gradient(ctx: CanvasRenderingContext2D, stops: string[], y0 = 0, y1 = H, bands = 7) {
  const key = stops.join() + y0 + ':' + y1;
  let c = skies.get(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = W / 2; c.height = Math.ceil((y1 - y0) / 2);
    const g = c.getContext('2d')!, n = (stops.length - 1) * bands, bh = c.height / n;
    const cols = Array.from({ length: n }, (_, i) => { const f = i / (n - 1) * (stops.length - 1), k = Math.min(stops.length - 2, Math.floor(f)); return mix(stops[k], stops[k + 1], f - k); });
    cols.forEach((col, i) => { const top = Math.round(i * bh); g.fillStyle = col; g.fillRect(0, top, c!.width, Math.round((i + 1) * bh) - top); });
    for (let i = 1; i < n; i++) {
      const yb = Math.round(i * bh);
      g.fillStyle = cols[i]; for (let x = 0; x < c.width; x += 2) g.fillRect(x, yb - 1, 1, 1);
      g.fillStyle = cols[i - 1]; for (let x = 1; x < c.width; x += 2) g.fillRect(x, yb, 1, 1);
    }
    skies.set(key, c);
  }
  ctx.drawImage(c, 0, y0, W, c.height * 2);
}
function stars({ rect, t }: Draw, count: number, maxY: number, color = '#e8eefc') {
  for (let i = 0; i < count; i++) {
    const x = (i * 173 + 31) % W, y = (i * 47 + 21) % maxY, on = Math.sin(t * (1 + i % 3) + i);
    rect(x, y, 2, 2, color + (on > 0 ? 'ff' : '55'));
    if (i % 7 === 0 && on > .6) { rect(x - 2, y, 6, 2, color + '88'); rect(x, y - 2, 2, 6, color + '88'); } // destello en cruz
  }
}
/** Colina o duna con línea de luz en la cresta. */
function ridge(d: Draw, color: string, base: number, amp: number, freq: number, shift = 0, rim = shade(color, .18)) {
  const f = (x: number) => base + Math.sin((x + shift) / freq) * amp + Math.sin((x + shift) / (freq * .37)) * amp * .3;
  const { ctx } = d; ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 8) ctx.lineTo(x, f(x));
  ctx.lineTo(W, H); ctx.fill();
  for (let x = 0; x < W; x += 4) d.rect(x, f(x + 2), 4, 2, rim);
}
export function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, 'transparent');
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
}
/** Disco en filas de píxeles con sombra a la derecha y brillo arriba a la izquierda (sol, luna, planeta). */
function disc(d: Draw, cx: number, cy: number, r: number, color: string, dark?: string, light?: string) {
  for (let dy = -r; dy < r; dy += 2) {
    const half = Math.sqrt(Math.max(0, r * r - (dy + 1) ** 2));
    d.rect(cx - half, cy + dy, half * 2, 2, color);
    const s = cx + half * .35 - dy * .25;
    if (dark && cx + half - s > 2) d.rect(s, cy + dy, cx + half - s, 2, dark);
    if (light && dy < -r * .15 && dy > -r * .85) d.rect(cx - half * .75, cy + dy, half * .45, 2, light);
  }
}

type Pal = { dark: string; mid: string; light: string; trunk: string; edge: string | null; snow?: string };
/** Pino en pixel art con luz a la izquierda, sombra a la derecha y flecos; 3 cuadros de vaivén. */
function pineSprite(size: number, p: Pal, frame: number) {
  const h = Math.round(58 * size), w = Math.round(h * .72) + 4, cx = Math.floor(w / 2);
  return pixelSprite('pine' + h + p.mid + (p.snow ?? '') + frame + p.edge, w, h, px => {
    const th = Math.round(h * .2), tw = Math.max(2, Math.round(h / 16));
    px(cx - Math.floor(tw / 2), h - th, tw, th, p.trunk); px(cx - Math.floor(tw / 2) + tw - 1, h - th, 1, th, shade(p.trunk, -.3));
    for (let i = 0; i < 3; i++) {
      const top = Math.round(i * h * .22), bot = Math.round(top + h * .4), maxHalf = h * (.2 + i * .07);
      for (let y = top; y <= bot; y++) {
        const k = (y - top) / (bot - top), half = Math.max(1, Math.round(maxHalf * k)), off = Math.round((frame - 1) * (1 - y / h) * 2);
        const x0 = cx - half + off, ww = half * 2 + 1, le = Math.round(ww * .3), ds = Math.round(ww * .68);
        px(x0, y, ww, 1, p.mid); px(x0, y, le, 1, p.light); px(x0 + ds, y, ww - ds, 1, p.dark);
        if (p.snow && k < .32) px(x0, y, Math.round(ww * .72), 1, p.snow);
        if (y === bot) for (let x = x0 + 1; x < x0 + ww - 1; x += 2) px(x, y + 1, 1, 1, p.snow && x < cx ? p.snow : p.dark);
      }
    }
  }, p.edge);
}
function pine(d: Draw, x: number, base: number, size: number, p: Pal, sway = 0) {
  blit(d.ctx, pineSprite(Math.round(size * 20) / 20, p, sway > .5 ? 2 : sway < -.5 ? 0 : 1), x, base);
}
/** Nube redondeada: luz arriba, sombra abajo y borde suave. */
function cloud(d: Draw, x: number, y: number, s: number, base: string) {
  const w = Math.round(34 * s), h = Math.round(13 * s);
  const spr = pixelSprite('cloud' + w + base, w, h, px => {
    const blobs = [[.24, .66, .24], [.5, .46, .32], [.76, .62, .23], [.38, .8, .24], [.64, .8, .24]];
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
      if (!blobs.some(([bx, by, r]) => Math.hypot(xx + .5 - bx * w, (yy + .5 - by * h) * 2.4) < r * w * .55)) continue;
      const k = yy / h; px(xx, yy, 1, 1, k < .38 ? shade(base, .22) : k > .74 ? shade(base, -.12) : base);
    }
  }, shade(base, -.24));
  blit(d.ctx, spr, x + w, y + h * 2);
}
function bird(d: Draw, x: number, y: number, flap: number, color: string) {
  const wing = Math.round(Math.sin(flap) * 3);
  d.rect(x - 8, y + wing, 6, 2, color); d.rect(x - 2, y, 4, 2, color); d.rect(x + 2, y + wing, 6, 2, color);
}
function tuft(d: Draw, x: number, y: number, color: string, h = 8) { // mata de hierba que se mece
  const s = Math.round(Math.sin(d.t * 2.2 + x * .07) * 1.6), light = shade(color, .2);
  for (const [dx, hh] of [[-3, h - 2], [0, h], [3, h - 3]]) { d.rect(x + dx, y - hh / 2, 2, hh / 2, color); d.rect(x + dx + s, y - hh, 2, hh / 2, dx ? color : light); }
}
function flower(d: Draw, x: number, y: number, color: string) {
  const s = Math.round(Math.sin(d.t * 1.8 + x) * 1.5);
  d.rect(x, y - 9, 2, 9, '#4d7c45'); d.rect(x + 2, y - 5, 2, 2, '#4d7c45');
  d.rect(x - 2 + s, y - 13, 6, 4, color); d.rect(x + s, y - 15, 2, 8, color); d.rect(x + s, y - 12, 2, 2, '#fff3b0');
}
function hopper(d: Draw, x: number, y: number, dir: number, color: string, hop: number) { // conejo / liebre
  const { ctx, rect } = d, dark = shade(color, -.18); ctx.save(); ctx.translate(Math.round(x), Math.round(y - hop)); ctx.scale(dir, 1);
  rect(-6, -8, 11, 7, color); rect(-6, -3, 11, 2, dark); rect(2, -11, 7, 6, color); rect(3, -17, 2, 6, color); rect(6, -16 + (hop > 2 ? 1 : 0), 2, 5, dark);
  rect(6, -9, 2, 2, '#222'); rect(-9, -7, 3, 3, '#ffffff'); rect(-5, -1, 4, 1, dark); rect(1, -1 + (hop > 1 ? -1 : 0), 4, 1, dark);
  ctx.restore();
}
function roam(t: number, speed: number, a: number, b: number) { // ida y vuelta entre a y b
  const u = wrap(t * speed, 1), k = u < .5 ? u * 2 : 2 - u * 2;
  return { x: a + (b - a) * k, dir: u < .5 ? 1 : -1 };
}
function leaves(d: Draw, colors: string[], n: number, fall: number) { // hojas que caen girando
  for (let i = 0; i < n; i++) {
    const y = wrap(i * 67 + d.t * fall * (.7 + i % 3 * .2), H + 20) - 10, x = wrap(i * 131 + Math.sin(d.t * 1.3 + i) * 30 + d.t * 18, W);
    d.rect(x, y, Math.max(2, Math.round(Math.abs(Math.sin(d.t * 3 + i)) * 6)), 4, colors[i % colors.length]);
  }
}
function crystal(d: Draw, x: number, y: number, h: number, color: string) { // cristal facetado: cara clara y cara oscura
  const { ctx } = d;
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x, y - h); ctx.lineTo(x + h * .28, y - h * .3); ctx.lineTo(x, y); ctx.lineTo(x - h * .28, y - h * .3); ctx.fill();
  ctx.fillStyle = shade(color, -.28); ctx.beginPath(); ctx.moveTo(x, y - h); ctx.lineTo(x + h * .28, y - h * .3); ctx.lineTo(x, y); ctx.fill();
  ctx.fillStyle = '#ffffffaa'; ctx.beginPath(); ctx.moveTo(x - 1, y - h + 4); ctx.lineTo(x - h * .14, y - h * .35); ctx.lineTo(x - 1, y - h * .25); ctx.fill();
}

const forest: World = {
  id: 'forest', name: 'Bosque de los Comienzos', level: 1, tagline: 'Donde empieza toda aventura.',
  ground: ['#335840', '#476b46', '#284d3c'], path: ['#a28c66', '#baa476', '#786d50'], label: ['#28433a', '#a7b99a'],
  back(d) {
    const { ctx, rect, t } = d;
    gradient(ctx, ['#0d2230', '#1c3d47', '#33605c', '#5e8466']);
    stars(d, 40, 190, '#d4e6cf');
    glow(ctx, 810, 64, 60, '#efe3b033');
    disc(d, 810, 64, 18, '#efe3b0', '#cdbd86', '#fff8d8'); rect(802, 56, 4, 4, '#d8ca95'); rect(814, 68, 6, 4, '#d8ca95'); rect(806, 72, 2, 2, '#d8ca95');
    for (let i = 0; i < 3; i++) cloud(d, wrap(i * 360 + t * (6 + i * 3), W + 200) - 140, 64 + i * 30, .9 + (i % 2) * .3, '#2c5258');
    ridge(d, '#28514f', 175, 26, 190, 40);
    ridge(d, '#1d4141', 212, 32, 143);
    const far: Pal = { dark: '#0e2c2c', mid: '#143a39', light: '#1f4c45', trunk: '#183b39', edge: '#0a2120' };
    for (let i = 0; i < 16; i++) pine(d, i * 72 - 25, 348 + (i % 3) * 12, .85 + (i % 4) * .12, far, Math.sin(t * 1.3 + i) * 1.5);
    for (let i = 0; i < 2; i++) bird(d, wrap(i * 420 - t * 38, W + 80) - 40, 120 + i * 30 + Math.sin(t + i) * 8, t * 10 + i, '#13282c');
  },
  mid(d) {
    const { rect, t } = d;
    GAPS.forEach((x, i) => tuft(d, x, 409, i % 2 ? '#5d8f4f' : '#3f7444'));
    SIDES.forEach((x, i) => tuft(d, x, 500, i % 2 ? '#6a9b55' : '#4b7d48', 10));
    [[190, '#f0a0c0'], [392, '#f6e27a'], [568, '#b9a7f0'], [757, '#f0a0c0'], [60, '#f6e27a'], [250, '#b9a7f0'], [720, '#f6e27a'], [922, '#f0a0c0']]
      .forEach(([x, c], i) => flower(d, x as number, i < 4 ? 409 : 500, c as string));
    [[214, 409], [602, 409], [36, 500]].forEach(([x, y]) => { // hongos
      rect(x - 2, y - 6, 4, 6, '#efe3c8'); rect(x, y - 6, 2, 6, '#d6c8a8'); rect(x - 6, y - 10, 12, 4, '#d6503f'); rect(x - 4, y - 12, 8, 2, '#d6503f'); rect(x - 6, y - 7, 12, 1, '#a83a2e');
      rect(x - 4, y - 10, 2, 2, '#fff'); rect(x + 2, y - 11, 2, 2, '#fff');
    });
    const r = roam(t, .045, 170, 420); hopper(d, r.x, 408, r.dir, '#a58a6a', Math.max(0, Math.sin(t * 7)) * 7);
    for (let i = 0; i < 2; i++) { // mariposas
      const x = 330 + i * 300 + Math.sin(t * .7 + i * 3) * 110 + Math.sin(t * 2.3) * 15, y = 350 + Math.sin(t * 1.9 + i) * 25, w = Math.round(Math.abs(Math.sin(t * 14 + i)) * 4) + 2, c = i ? '#f6e27a' : '#f0a0c0';
      rect(x - w, y - 3, w, 6, c); rect(x + 2, y - 3, w, 6, c); rect(x, y - 3, 2, 6, '#333');
    }
  },
  front(d) {
    const { t } = d, near: Pal = { dark: '#235640', mid: '#2f7350', light: '#4c9762', trunk: '#4a3a2a', edge: null };
    pine(d, -32, 400, 1.55, near, Math.sin(t * 1.1) * 1.5);
    pine(d, 992, 403, 1.6, near, Math.sin(t * 1.1 + 2) * 1.5);
  },
  fx(d) {
    const { ctx, rect, t } = d;
    leaves(d, ['#d9883f', '#c95f3a', '#8fbf5a', '#e8b84a'], 18, 28);
    for (let i = 0; i < 16; i++) { // luciérnagas
      const x = wrap(i * 61 + Math.sin(t * .6 + i) * 40, W), y = 300 + Math.sin(t * .9 + i * 2) * 50 + (i % 4) * 20;
      if (Math.sin(t * 2 + i * 1.7) > -.2) { glow(ctx, x, y, 10, '#e9f59a55'); rect(x - 1, y - 1, 2, 2, '#f8ffc8'); }
    }
  }
};

const beach: World = {
  id: 'beach', name: 'Playa Coral', level: 3, tagline: 'Olas, gaviotas y brisa salada.',
  ground: ['#e2c58f', '#f0d7a3', '#c9a970'], path: ['#d4b27a', '#e8cd96', '#a98a5a'], label: ['#2c5f6b', '#d9f1ef'],
  back(d) {
    const { ctx, rect, t } = d;
    gradient(ctx, ['#3f9fd2', '#7cc5e4', '#bfe3ea', '#f6d9ac'], 0, 260);
    glow(ctx, 170, 95, 90 + Math.sin(t * 1.5) * 6, '#fff4c066');
    disc(d, 170, 95, 24, '#fff1b8', '#fbe39a', '#ffffff');
    for (let i = 0; i < 4; i++) cloud(d, wrap(i * 300 + t * (9 + i * 4), W + 220) - 160, 40 + (i % 3) * 34, 1 + (i % 2) * .4, '#f4fbff');
    gradient(ctx, ['#3a9cbc', '#2a80a8', '#1d6a8c'], 250, 366);
    for (let dx = -64; dx <= 64; dx += 2) { const h = (1 - (dx / 64) ** 2) * 20; rect(720 + dx, 252 - h, 2, h, dx > 20 ? '#3f7d66' : '#4f8f78'); rect(720 + dx, 252 - h, 2, 2, '#6fae8f'); } // isla lejana
    rect(724, 214, 4, 20, '#7a5a3a'); rect(712, 210, 12, 4, '#3f8a55'); rect(726, 208, 14, 4, '#3f8a55'); rect(720, 204, 10, 4, '#4f9a62');
    for (let row = 0; row < 6; row++) for (let x = 0; x < W; x += 24) { // olas que avanzan
      const y = 258 + row * 18 + Math.sin(x / 40 + t * 2 + row) * 3;
      rect(wrap(x + t * (12 + row * 4), W), y, 12, 2, row % 2 ? '#7fd0e4' : '#bfeaf3');
    }
    for (let i = 0; i < 10; i++) if (Math.sin(t * 3 + i * 5) > .6) { const x = (i * 97) % W, y = 262 + (i * 23) % 90; rect(x, y, 2, 2, '#ffffff'); rect(x - 2, y, 6, 2, '#ffffff88'); }
    const boat = wrap(t * 14, W + 120) - 60, bob = Math.round(Math.sin(t * 2)); // velero lejano
    rect(boat - 18, 262 + bob, 36, 6, '#7b4f35'); rect(boat - 18, 262 + bob, 36, 2, '#a06a48'); rect(boat - 14, 268 + bob, 28, 2, '#5e3b28');
    rect(boat - 1, 222 + bob, 2, 40, '#5e3b28');
    for (let k = 0; k < 18; k++) rect(boat + 1, 224 + bob + k * 2, 2 + k, 2, k < 6 ? '#ffffff' : '#efe8d6');
    rect(boat + 1, 218 + bob, 8, 4, '#e8574a');
    const foam = 352 + Math.sin(t * 1.6) * 6; // orilla que respira
    rect(0, foam, W, 8, '#e8fbff'); for (let x = 0; x < W; x += 8) rect(x + (Math.floor(t * 2) % 2) * 4, foam + 8, 4, 2, '#e8fbff'); rect(0, foam + 10, W, 8, '#cdb784');
    for (let i = 0; i < 3; i++) bird(d, wrap(i * 330 + t * 45, W + 80) - 40, 140 + i * 25 + Math.sin(t * 1.4 + i) * 10, t * 9 + i, '#ffffff');
    const jump = wrap(t, 7); // delfín que salta cada 7 s
    if (jump < 1.4) {
      const k = jump / 1.4, x = 380 + k * 110, y = 300 - Math.sin(Math.PI * k) * 42;
      ctx.save(); ctx.translate(x, y); ctx.rotate((k - .5) * 2.2);
      rect(-14, -4, 28, 8, '#5e7f99'); rect(-14, -4, 28, 2, '#7d9fb8'); rect(-10, 2, 20, 3, '#c9d9e3'); rect(-2, -8, 6, 4, '#4d6c85'); rect(-18, -6, 4, 12, '#4d6c85'); rect(9, -2, 2, 2, '#111');
      ctx.restore();
    }
    for (const at of [0, 1.4]) { const s = jump - at; if (s >= 0 && s < .5) for (let i = 0; i < 6; i++) rect(380 + at / 1.4 * 110 + (i - 2.5) * 5, 300 - Math.sin((i + 1) / 7 * Math.PI) * s * 50, 2, 4, '#e8fbff'); }
  },
  mid(d) {
    const { ctx, rect, t } = d;
    GAPS.forEach((x, i) => { if (i % 3 === 0) { rect(x - 8, 400 + i % 2 * 4, 14, 2, '#cfae76'); rect(x - 6, 398 + i % 2 * 4, 10, 2, '#f6e2b4'); } }); // ondas de arena
    [48, 230, 905].forEach(x => tuft(d, x, 500, '#8fae5a', 12));
    [[205, 406, '#f08a6a'], [580, 404, '#f4b860'], [262, 494, '#e8735a']].forEach(([x, y, c]) => { // estrellas de mar
      const xx = x as number, yy = y as number, col = c as string;
      rect(xx - 5, yy - 2, 10, 4, col); rect(xx - 2, yy - 5, 4, 10, col); rect(xx - 4, yy + 2, 2, 2, col); rect(xx + 2, yy + 2, 2, 2, col); rect(xx, yy - 1, 2, 2, shade(col, .3));
    });
    [[360, 407], [418, 403], [745, 405], [700, 497]].forEach(([x, y]) => { rect(x - 4, y - 4, 8, 4, '#f6e6d4'); rect(x - 2, y - 6, 4, 2, '#f6e6d4'); rect(x - 2, y - 4, 2, 4, '#d9b8a0'); rect(x + 2, y - 4, 2, 4, '#d9b8a0'); });
    const s = Math.sin(t * 1.3) * 2; // sombrilla con la tela al viento
    rect(774, 340, 4, 68, '#e8e1d4'); rect(776, 340, 2, 68, '#bfb6a6');
    ctx.fillStyle = '#e8574a'; ctx.beginPath(); ctx.moveTo(740 + s, 354); ctx.quadraticCurveTo(775, 316, 810 + s, 354); ctx.fill();
    ctx.fillStyle = '#f7f1e1'; ctx.beginPath(); ctx.moveTo(756 + s, 354); ctx.quadraticCurveTo(775, 322, 766 + s, 354); ctx.fill();
    ctx.beginPath(); ctx.moveTo(784 + s, 354); ctx.quadraticCurveTo(775, 322, 794 + s, 354); ctx.fill();
    rect(740 + s, 352, 70, 2, '#b8443a');
    rect(718, 400, 28, 6, '#3a8fb0'); rect(718, 400, 28, 2, '#f7f1e1'); rect(718, 404, 28, 2, '#2c6f8a'); // toalla
  },
  front(d) {
    const { ctx, rect, t } = d;
    [[28, 1], [930, -1]].forEach(([x, side], k) => { // palmeras que se mecen
      const sway = Math.sin(t * 1.2 + k) * 4;
      for (let i = 0; i < 10; i++) { const sx = x + side * i * 1.5 + sway * i / 10, sy = 400 - i * 16; rect(sx, sy, 12, 17, '#9e7045'); rect(sx + 8, sy, 4, 17, '#7a5232'); rect(sx, sy + 14, 12, 2, '#6b4728'); }
      const tx = x + side * 15 + sway + 6, ty = 240;
      for (let l = 0; l < 6; l++) {
        const a = l / 6 * Math.PI * 2 + Math.sin(t * 1.5 + l) * .08;
        ctx.fillStyle = l % 2 ? '#3f9a5a' : '#4fae68';
        ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(tx + Math.cos(a) * 50, ty + Math.sin(a) * 20 - 20, tx + Math.cos(a) * 75, ty + Math.abs(Math.sin(a)) * 30 + 10); ctx.lineTo(tx, ty + 6); ctx.fill();
      }
      rect(tx - 6, ty, 8, 8, '#6b4a2b'); rect(tx + 2, ty + 3, 8, 8, '#5d3f24'); rect(tx - 4, ty + 2, 2, 2, '#8a6a48');
    });
    const cx = 200 + Math.sin(t * .5) * 160, leg = Math.round(Math.sin(t * 12)), claw = Math.round(Math.sin(t * 3)); // cangrejo
    rect(cx - 10, 486, 20, 10, '#e0573f'); rect(cx - 10, 486, 20, 2, '#f07a5e'); rect(cx - 10, 494, 20, 2, '#b8402c');
    rect(cx - 15, 482 + leg + claw, 5, 5, '#e0573f'); rect(cx + 10, 482 - leg + claw, 5, 5, '#e0573f');
    rect(cx - 12, 496, 2, 2 + leg, '#b8402c'); rect(cx + 10, 496, 2, 2 - leg, '#b8402c');
    rect(cx - 5, 482, 2, 4, '#e0573f'); rect(cx + 3, 482, 2, 4, '#e0573f'); rect(cx - 5, 480, 2, 2, '#222'); rect(cx + 3, 480, 2, 2, '#222');
  }
};

const desert: World = {
  id: 'desert', name: 'Desierto de Ámbar', level: 5, tagline: 'Dunas infinitas bajo un sol de fuego.',
  ground: ['#d99a59', '#e7b170', '#b97b43'], path: ['#c48a52', '#dba468', '#9a6a3c'], label: ['#5a3524', '#f6d3a5'],
  back(d) {
    const { ctx, rect, t } = d;
    gradient(ctx, ['#2c2150', '#8e3f6a', '#e8784a', '#f7c470']);
    glow(ctx, 640, 225, 150, '#ffd27a66');
    disc(d, 640, 225, 52, '#ffdd8a', '#ffc86a', '#fff2c0');
    for (let i = 0; i < 5; i++) rect(588, 210 + i * 9, 104, 2, '#f0864b');
    [[110, 270, 90, 46], [420, 282, 60, 30], [860, 266, 110, 52]].forEach(([x, base, w, h]) => { // mesetas lejanas con estratos
      rect(x - w / 2, base - h, w, h, '#a5573f'); rect(x - w / 2 - 6, base - h, w + 12, 6, '#c2704f'); rect(x + w / 4, base - h + 6, w / 4, h - 6, '#8a4632');
      for (let s = 1; s < 4; s++) rect(x - w / 2, base - h + s * h / 4, w, 2, '#94503a');
    });
    ridge(d, '#c26a4a', 250, 22, 180, t * 4);
    ridge(d, '#d6844f', 300, 18, 120, -t * 6);
    for (let i = 0; i < 6; i++) { // cactus lejanos
      const x = 60 + i * 170, h = 40 + (i % 3) * 14, c = '#7d5a3e', top = 330 - h;
      rect(x, top, 10, h, c); rect(x, top, 2, h, '#94704e'); rect(x - 10, top + 14, 10, 6, c); rect(x - 10, top + 4, 6, 12, c); rect(x + 10, top + 22, 10, 6, c); rect(x + 14, top + 10, 6, 14, c);
    }
    for (let i = 0; i < 2; i++) { const a = t * .6 + i * Math.PI; bird(d, 300 + Math.cos(a) * 110, 120 + Math.sin(a) * 30, t * 4 + i, '#2b1d2e'); } // buitres en círculo
    ctx.globalAlpha = .18; // espejismo de calor
    for (let i = 0; i < 6; i++) rect(Math.sin(t * 2 + i) * 20 + i * 160, 340 + i % 3 * 6, 120, 2, '#fff3d0');
    ctx.globalAlpha = 1;
  },
  mid(d) {
    const { rect, t } = d;
    GAPS.forEach((x, i) => { if (i % 2) tuft(d, x, 409, '#a8864f', 7); else if (i % 4 === 0) { rect(x - 6, 402, 12, 7, '#9c6a45'); rect(x - 4, 400, 8, 3, '#b8845a'); rect(x + 2, 404, 4, 5, '#7e5236'); } });
    [[30, 500], [935, 502]].forEach(([x, y], k) => { // cactus con flor
      rect(x - 5, y - 36, 10, 36, '#5f8a4a'); rect(x - 3, y - 36, 2, 36, '#78a35a'); rect(x + 3, y - 36, 2, 36, '#4a7038');
      rect(x - 13, y - 24, 8, 6, '#5f8a4a'); rect(x - 13, y - 32, 6, 12, '#5f8a4a'); rect(x - 13, y - 32, 2, 12, '#78a35a');
      rect(x + 5, y - 18, 8, 6, '#5f8a4a'); rect(x + 8, y - 28, 6, 14, '#5f8a4a'); rect(x + 12, y - 28, 2, 14, '#4a7038');
      for (let s = 0; s < 5; s++) rect(x - 1, y - 32 + s * 7, 2, 2, '#e8e0b0'); // espinas
      const bloom = 2 + Math.round(Math.sin(t * 1.5 + k) + 1); rect(x - bloom, y - 40, bloom * 2 + 2, 4, '#f27fb2'); rect(x, y - 40, 2, 2, '#ffd0e4');
    });
    const lx = 545 + Math.sin(t * .5) * 45 + Math.sin(t * 2.7) * 4, dir = Math.cos(t * .5) > 0 ? 1 : -1, leg = Math.round(Math.sin(t * 25)); // lagartija
    rect(lx - 8, 403, 16, 4, '#7a8f3a'); rect(lx - 8, 403, 16, 2, '#96ab4a'); rect(lx + dir * 8 - (dir < 0 ? 4 : 0), 402, 6, 4, '#7a8f3a'); rect(lx - dir * 14 + Math.sin(t * 9), 405, 8, 2, '#7a8f3a');
    rect(lx - 6, 407 + leg, 2, 2, '#5f702d'); rect(lx + 4, 407 - leg, 2, 2, '#5f702d');
  },
  front(d) {
    const { ctx, t } = d;
    const x = wrap(t * 90, W + 200) - 100, y = 470 - Math.abs(Math.sin(t * 4)) * 22, a = t * 6; // planta rodadora
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) { ctx.strokeStyle = i % 2 ? '#8b6a3e' : '#a8854f'; ctx.beginPath(); ctx.arc(0, 0, 8 + i * 2, i, i + 4); ctx.stroke(); }
    ctx.restore();
  },
  fx(d) {
    const { rect, t } = d;
    const dx = wrap(t * 22, W + 120) - 60; // remolino de polvo
    for (let j = 0; j < 9; j++) rect(dx + Math.sin(t * 9 + j) * (2 + j * .8) - (3 + j * 2), 402 - j * 8, 6 + j * 4, 2, '#f0c99088');
    for (let i = 0; i < 30; i++) rect(wrap(i * 53 + t * (120 + i % 5 * 30), W), 380 + (i * 37) % 120 + Math.sin(t * 3 + i) * 4, 2, 2, '#fbe3b6aa');
  }
};

const snow: World = {
  id: 'snow', name: 'Cumbres Nevadas', level: 8, tagline: 'Auroras que bailan sobre el hielo.',
  ground: ['#cfdeea', '#e8f1f8', '#a9bfd2'], path: ['#9fb7cc', '#bcd0e0', '#7f9ab2'], label: ['#23415d', '#dceaf5'],
  back(d) {
    const { ctx, rect, t } = d;
    gradient(ctx, ['#050b1c', '#0f2244', '#264470', '#5577a0']);
    stars(d, 50, 200);
    ctx.globalCompositeOperation = 'lighter'; // aurora boreal
    for (let band = 0; band < 3; band++) for (let x = 0; x < W; x += 6) {
      const y = 70 + band * 22 + Math.sin(x / 90 + t * .8 + band) * 25 + Math.sin(x / 33 + t * 1.7) * 6;
      const a = hexA((Math.sin(x / 140 - t + band * 2) * .5 + .5) * .35 + .08);
      rect(x, y, 6, 40 + band * 8, (band === 1 ? '#5ef2b0' : band === 2 ? '#9a7bff' : '#3fd3c5') + a);
    }
    ctx.globalCompositeOperation = 'source-over';
    [[120, 130], [380, 100], [700, 120], [900, 150]].forEach(([x, top]) => { // montañas: cara iluminada y cara en sombra
      ctx.fillStyle = '#4a6c96'; ctx.beginPath(); ctx.moveTo(x - 220, 340); ctx.lineTo(x, top); ctx.lineTo(x + 20, 340); ctx.fill();
      ctx.fillStyle = '#2f4b73'; ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + 220, 340); ctx.lineTo(x + 18, 340); ctx.fill();
      ctx.fillStyle = '#eef5fc'; ctx.beginPath(); ctx.moveTo(x - 46, top + 42); ctx.lineTo(x, top); ctx.lineTo(x + 6, top + 48); ctx.lineTo(x - 12, top + 40); ctx.lineTo(x - 26, top + 50); ctx.fill();
      ctx.fillStyle = '#b8cde3'; ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + 46, top + 42); ctx.lineTo(x + 24, top + 36); ctx.lineTo(x + 6, top + 48); ctx.fill();
    });
    const far: Pal = { dark: '#18354a', mid: '#204459', light: '#2c5870', trunk: '#2a3c4a', edge: '#102231', snow: '#e8f1f8' };
    for (let i = 0; i < 16; i++) pine(d, i * 72 - 25, 352 + (i % 3) * 10, .75 + (i % 4) * .1, far, Math.sin(t + i));
  },
  mid(d) {
    const { rect, t } = d;
    [180, 560, 610, 790, 30, 250, 930].forEach((x, i) => { const y = i < 4 ? 409 : 502; rect(x - 10, y - 6, 20, 6, '#f4f8fc'); rect(x - 6, y - 9, 12, 3, '#f4f8fc'); rect(x + 2, y - 6, 8, 6, '#d4e2ef'); });
    const sx = 378, scarf = Math.round(Math.sin(t * 3) * 3); // muñeco de nieve con sombra azul
    rect(sx - 10, 392, 20, 16, '#f4f8fc'); rect(sx + 4, 392, 6, 16, '#d4e2ef'); rect(sx - 8, 390, 16, 2, '#f4f8fc');
    rect(sx - 7, 380, 14, 12, '#f4f8fc'); rect(sx + 3, 380, 4, 12, '#d4e2ef'); rect(sx - 5, 369, 10, 11, '#f4f8fc'); rect(sx + 2, 369, 3, 11, '#d4e2ef');
    rect(sx - 7, 366, 14, 3, '#22252b'); rect(sx - 4, 358, 8, 8, '#22252b'); rect(sx - 4, 363, 8, 2, '#c0392b');
    rect(sx - 3, 372, 2, 2, '#22252b'); rect(sx + 2, 372, 2, 2, '#22252b'); rect(sx + 3, 375, 6, 2, '#f2913a');
    rect(sx - 7, 379, 14, 3, '#c0392b'); rect(sx - 6 + scarf, 382, 4, 8, '#c0392b'); rect(sx - 6 + scarf, 388, 4, 2, '#8e2a1f');
    rect(sx - 18, 382 + Math.round(Math.sin(t * 2)), 10, 2, '#6b4a2b'); rect(sx + 7, 380, 10, 2, '#6b4a2b'); rect(sx + 15, 376, 2, 4, '#6b4a2b');
    for (let i = 0; i < 3; i++) rect(sx - 1, 384 + i * 6, 2, 2, '#22252b');
    const h = roam(t, .05, 520, 790); hopper(d, h.x, 408, h.dir, '#e4e9ef', Math.max(0, Math.sin(t * 7.5)) * 8);
  },
  front(d) {
    const { rect, t } = d;
    const px = wrap(80 + t * 25, W + 60) - 30, w = Math.round(Math.sin(t * 10) * 2); // pingüino
    rect(px - 8, 472 + w, 16, 20, '#1d2633'); rect(px - 4, 478 + w, 10, 13, '#f2f6fa'); rect(px + 3, 476 + w, 6, 2, '#f2a33a'); rect(px, 476 + w, 2, 2, '#111');
    rect(px - 10, 480 + w, 2, 8, '#1d2633'); rect(px - 6, 492, 4, 2, '#f2a33a'); rect(px + 2, 492, 4, 2, '#f2a33a');
  },
  fx(d) {
    const { rect, t } = d;
    for (let i = 0; i < 26; i++) if (Math.sin(t * 2.5 + i * 7.3) > .75) { const x = (i * 157) % W, y = 366 + (i * 41) % 140; rect(x, y, 2, 2, '#ffffff'); rect(x - 2, y, 6, 2, '#ffffff88'); } // brillos en la nieve
    for (let i = 0; i < 90; i++) { const y = wrap(i * 41 + t * (30 + i % 4 * 12), H), x = wrap(i * 97 + Math.sin(t + i) * 18, W); rect(x, y, 2, 2, i % 5 ? '#ffffffcc' : '#ffffff'); } // nevada
  }
};

const neon: World = {
  id: 'neon', name: 'Ciudad Neón', level: 12, tagline: 'La ciudad que nunca duerme.',
  ground: ['#24203a', '#2f2a4a', '#1a1730'], path: ['#3a2f5c', '#ff4fd8', '#1c1838'], label: ['#2a1640', '#ff9cf0'],
  back(d) {
    const { ctx, rect, t } = d;
    gradient(ctx, ['#080316', '#250c44', '#521866', '#f0608a']);
    glow(ctx, 480, 330, 260, '#ff4fd833');
    for (let i = 0; i < 20; i++) { const x = i * 50, h = 90 + (i * 37) % 110; rect(x, 340 - h, 46, h, '#1d1238'); rect(x, 340 - h, 46, 2, '#2c1c50'); } // horizonte lejano
    const s = Math.floor(t * .7);
    for (let b = 0; b < 9; b++) { // edificios con ventanas vivas, sombra lateral y azoteas
      const x = b * 110 - 10, w = 80, h = 150 + (b * 53) % 120, top = 360 - h;
      rect(x, top, w, h, '#120b26'); rect(x + w - 10, top, 10, h, '#0b0619'); rect(x, top, w, 2, '#2a1c4a');
      for (let r = 0; r < h / 16 - 1; r++) for (let c = 0; c < 4; c++) {
        const on = ((b * 131 + r * 17 + c * 7 + s * (b % 3 + 1)) % 5) > 1, wx = x + 8 + c * 18, wy = top + 10 + r * 16;
        if (on) { const col = (b + c) % 3 ? '#ffd86b' : '#7ff6ff'; rect(wx, wy, 10, 8, col); rect(wx, wy, 4, 2, shade(col, .4)); } else rect(wx, wy, 10, 8, '#1c1236');
      }
      if (b % 2 === 0) { rect(x + 16, top - 14, 2, 14, '#3b3550'); if (Math.sin(t * 3 + b) > 0) rect(x + 15, top - 16, 4, 4, '#ff4f6d'); } // antena con luz
      else { rect(x + 50, top - 10, 16, 10, '#2a2240'); rect(x + 50, top - 10, 16, 2, '#3b3550'); } // depósito de agua
      if (b % 3 === 1 && Math.sin(t * 7 + b) > -.6) { // letrero que parpadea
        ctx.font = 'bold 16px monospace'; ctx.textAlign = 'center'; ctx.fillStyle = b % 2 ? '#ff4fd8' : '#4ff6ff';
        ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 12; ctx.fillText(['TASK', 'GOTCHI', 'XP+', 'LVL'][b % 4], x + w / 2, top - 20); ctx.shadowBlur = 0;
      }
    }
    for (let i = 0; i < 3; i++) { // autos voladores
      const dir = i % 2 ? -1 : 1, x = wrap(i * 300 + dir * t * (140 + i * 40), W + 100) - 50, y = 110 + i * 45;
      glow(ctx, x - dir * 18, y + 4, 12, '#ff4fd888');
      rect(x - 14, y, 28, 8, '#c3c8e8'); rect(x - 14, y + 6, 28, 2, '#8a8fb0'); rect(x - 8, y - 6, 14, 6, '#7ff6ff'); rect(x - 6, y - 6, 4, 2, '#d8feff'); rect(x + dir * 14 - (dir < 0 ? 4 : 0), y + 2, 4, 4, '#ff4f6d');
    }
  },
  mid(d) {
    const { ctx, rect, t } = d;
    [200, 590, 765].forEach(x => { rect(x, 322, 4, 86, '#3b3550'); rect(x, 322, 2, 86, '#5a527a'); rect(x, 322, 18, 4, '#3b3550'); rect(x + 10, 326, 10, 4, '#555066'); rect(x - 4, 404, 12, 4, '#3b3550'); }); // farolas
    [[380, 432, 34], [715, 438, 26], [150, 496, 30]].forEach(([x, y, w]) => { // charcos
      ctx.fillStyle = '#16122e'; ctx.beginPath(); ctx.ellipse(x, y, w, 6, 0, 0, Math.PI * 2); ctx.fill();
      rect(x - w / 2, y - 2, w / 3, 2, '#ff4fd8'); rect(x + 2, y, w / 4, 2, '#4ff6ff');
    });
    rect(538, 436, 24, 6, '#3a3456'); rect(538, 436, 24, 2, '#4f4870'); // tapa de alcantarilla
    const c = roam(t, .04, 30, 270), step = Math.round(Math.sin(t * 12)); // gato
    ctx.save(); ctx.translate(Math.round(c.x), 500); ctx.scale(c.dir, 1);
    rect(-8, -8, 14, 6, '#2a2438'); rect(4, -12, 8, 6, '#2a2438'); rect(5, -14, 2, 2, '#2a2438'); rect(9, -14, 2, 2, '#2a2438'); rect(8, -10, 2, 2, '#ffe14f');
    rect(-7, -2, 2, 2 + step, '#2a2438'); rect(3, -2, 2, 2 - step, '#2a2438');
    rect(-11, -10 + Math.round(Math.sin(t * 4) * 2), 3, 6, '#2a2438'); rect(-13, -14 + Math.round(Math.sin(t * 4 + 1) * 2), 3, 5, '#2a2438');
    ctx.restore();
  },
  fx(d) {
    const { ctx, rect, t } = d;
    [200, 590, 765].forEach((x, i) => { // luz de las farolas, una parpadea
      if (i === 1 && Math.sin(t * 23) > .85 && Math.sin(t * 1.3) > .2) return;
      rect(x + 10, 326, 10, 4, '#fff3c4'); glow(ctx, x + 15, 328, 18, '#fff3c477');
      ctx.fillStyle = '#fff3c418'; ctx.beginPath(); ctx.moveTo(x + 11, 330); ctx.lineTo(x + 19, 330); ctx.lineTo(x + 42, 408); ctx.lineTo(x - 12, 408); ctx.fill();
    });
    [[380, 432, 34], [715, 438, 26], [150, 496, 30]].forEach(([x, y, w], i) => { // gotas en los charcos
      for (let k = 0; k < 2; k++) {
        const p = wrap(t * 1.4 + i * .37 + k * .5, 1); ctx.strokeStyle = '#a9b4ff' + hexA((1 - p) * .65); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(x - w / 3 + k * w / 2, y, 2 + p * 9, 1 + p * 2, 0, 0, Math.PI * 2); ctx.stroke();
      }
    });
    for (let i = 0; i < 5; i++) { const k = wrap(t * .6 + i / 5, 1), s = 4 + k * 12; rect(550 + Math.sin(k * 5 + i) * 6 - s / 2, 434 - k * 60, s, s, '#d9d4ff' + hexA((1 - k) * .32)); } // vapor
    ctx.strokeStyle = '#a9b4ff66'; ctx.lineWidth = 2; ctx.beginPath(); // lluvia
    for (let i = 0; i < 110; i++) { const x = wrap(i * 89 - t * 60, W), y = wrap(i * 53 + t * 520, H); ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 12); }
    ctx.stroke();
  }
};

const stellar: World = {
  id: 'stellar', name: 'Reino Estelar', level: 16, tagline: 'Islas flotantes entre galaxias.',
  ground: ['#3b2f6b', '#4b3d85', '#2a2050'], path: ['#6a58b5', '#a996ff', '#43367e'], label: ['#241a4a', '#d7caff'],
  back(d) {
    const { ctx, rect, t } = d;
    gradient(ctx, ['#02030c', '#120a30', '#2a1054', '#4a2a80']);
    glow(ctx, 260, 140, 170 + Math.sin(t * .7) * 15, '#b94fff33'); glow(ctx, 720, 210, 150 + Math.cos(t * .6) * 15, '#4fb3ff2a');
    stars(d, 90, 340);
    const wx = wrap(t * 14, W + 360) - 180, wy = 150 + Math.sin(t * .5) * 12, tail = Math.sin(t * 1.5) * 8; // ballena espacial
    ctx.fillStyle = '#3a2f7a'; ctx.beginPath(); ctx.ellipse(wx, wy, 60, 20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4a3d92'; ctx.beginPath(); ctx.ellipse(wx - 4, wy - 8, 44, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5a4aa0'; ctx.beginPath(); ctx.ellipse(wx + 6, wy + 10, 46, 7, 0, 0, Math.PI * 2); ctx.fill();
    for (let k = 0; k < 6; k++) rect(wx - 20 + k * 8, wy + 8, 2, 6, '#3a2f7a');
    ctx.fillStyle = '#3a2f7a'; ctx.beginPath(); ctx.moveTo(wx - 55, wy); ctx.lineTo(wx - 86, wy - 14 + tail); ctx.lineTo(wx - 80, wy + 12 + tail); ctx.fill();
    rect(wx + 40, wy - 6, 4, 4, '#e8e0ff'); rect(wx + 42, wy - 6, 2, 2, '#1a1238'); rect(wx - 10, wy + 14, 12, 4, '#3a2f7a');
    for (let i = 0; i < 5; i++) rect(wx - 30 + i * 14, wy - 10 + (i % 2) * 4, 2, 2, '#9fe7ff' + (Math.sin(t * 3 + i) > 0 ? 'ff' : '66'));
    const ma = t * .8, moon = () => disc(d, 780 + Math.cos(ma) * 72, 95 + Math.sin(ma) * 18, 7, '#cfc6ff', '#a49ad8');
    if (Math.sin(ma) < 0) moon(); // la luna pasa por detrás y por delante del planeta
    disc(d, 780, 95, 34, '#e6a26b', '#c47e4e', '#f6c690'); rect(748, 88, 64, 4, '#d18a57'); rect(752, 104, 56, 4, '#d18a57'); rect(758, 78, 30, 2, '#f0b47c'); // planeta anillado
    ctx.strokeStyle = '#f5d9a8'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(780, 95, 60, 13, -.3, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#c9a878'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(780, 95, 54, 10, -.3, 0, Math.PI * 2); ctx.stroke();
    if (Math.sin(ma) >= 0) moon();
    const cycle = wrap(t, 6); // estrella fugaz cada 6 s
    if (cycle < 1) { const x = 100 + cycle * 500, y = 40 + cycle * 120; for (let k = 0; k < 10; k++) rect(x - k * 6, y - k * 1.5, 4, 2, '#ffffff' + hexA(1 - k / 10)); }
    [[150, 230, 70], [480, 190, 50], [820, 250, 60]].forEach(([x, y, w], i) => { // islas flotantes con estratos de roca
      const yy = Math.round(y + Math.sin(t * 1.2 + i * 2) * 8);
      for (let r = 0; r < w * .9; r += 2) { const k = r / (w * .9), half = w * (1 - k) * (1 - k * .3); rect(x - half + k * w * .1, yy + r, half * 2, 2, k < .2 ? '#6a5a9a' : k < .5 ? '#56478a' : '#433670'); rect(x + half * .5, yy + r, half * .5, 2, '#3a2f66'); }
      rect(x - w, yy - 6, w * 2, 8, '#7be0b0'); rect(x - w, yy - 6, w * 2, 2, '#a3f5d0'); rect(x - w, yy + 2, w * 2, 2, '#4fae84');
      for (let k = 0; k < 4; k++) rect(x - w * .5 + k * w * .3, yy - 12 - k % 2 * 4, 6, 8, '#a3f5d0');
      for (let k = 0; k < 6; k++) rect(x + w * .6, yy + 2 + wrap(k * 12 + t * 40, 70), 4, 6, '#8fd8ff99'); // cascada al vacío
    });
    ridge(d, '#2a1f55', 320, 18, 110);
  },
  mid(d) {
    [[190, 409, 18, '#7be0ff'], [205, 409, 11, '#b98cff'], [395, 409, 14, '#ff8cd9'], [570, 409, 20, '#7be0b0'], [585, 409, 12, '#7be0ff'], [760, 409, 16, '#b98cff'],
      [40, 502, 26, '#7be0ff'], [58, 502, 15, '#ff8cd9'], [915, 502, 24, '#b98cff'], [934, 502, 14, '#7be0b0']].forEach(([x, y, h, c]) => crystal(d, x as number, y as number, h as number, c as string));
  },
  fx(d) {
    const { ctx, rect, t } = d;
    [[190, 409, 18, '#7be0ff'], [395, 409, 14, '#ff8cd9'], [570, 409, 20, '#7be0b0'], [760, 409, 16, '#b98cff'], [40, 502, 26, '#7be0ff'], [915, 502, 24, '#b98cff']]
      .forEach(([x, y, h, c]) => glow(ctx, x as number, (y as number) - (h as number) / 2, (h as number) * 1.3, (c as string) + hexA(.18 + Math.sin(t * 2 + (x as number)) * .12)));
    for (let i = 0; i < 5; i++) { const x = GAPS[i * 3] + Math.sin(t * .8 + i) * 12, y = 380 + Math.sin(t * 1.6 + i * 2) * 10; glow(ctx, x, y, 10, '#c9b6ff55'); rect(x - 1, y - 1, 2, 2, '#f3edff'); } // orbes
    for (let i = 0; i < 30; i++) { const x = wrap(i * 71 + Math.sin(t + i) * 15, W), y = H - wrap(i * 37 + t * (20 + i % 4 * 8), 220); glow(ctx, x, y, 6, '#c9b6ff44'); rect(x, y, 2, 2, '#efe6ff'); } // chispas que suben
  }
};

export const WORLDS: World[] = [forest, beach, desert, snow, neon, stellar];
export const unlockedWorlds = (level: number) => WORLDS.filter(w => w.level <= level);
