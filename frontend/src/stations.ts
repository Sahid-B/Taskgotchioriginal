// Los cinco lugares del mundo en pixel art: cocina, tablón, taller, fogata y portal.
// La parte fija de cada uno es un sprite en caché; luces, fuego, humo y remolino se animan encima.
import { blit, pixelSprite, place } from './pixel';
import { glow } from './worlds';

type Rect = (x: number, y: number, w: number, h: number, c: string) => void;
const BASE = 408;
const alpha = (a: number) => Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, '0');
const WOOD = '#9a7350', WOOD_DARK = '#7d5c40', WOOD_LIGHT = '#a98058', BEAM = '#6b4e36', BEAM_LIGHT = '#8a6646', TRIM = '#3d2a1d';
const STONE = '#7a807a', STONE_LIGHT = '#8c928b', STONE_HI = '#a3a9a1', MORTAR = '#5d625d', MOSS = '#5d8f4f';

const house = () => pixelSprite('house', 58, 62, px => {
  const c = 28;
  px(38, 3, 7, 16, '#8a5a44'); for (let y = 5; y < 19; y += 3) px(38, y, 7, 1, '#6e4535'); px(41, 4, 1, 1, '#6e4535'); px(37, 1, 9, 3, '#5b4a40'); px(37, 1, 9, 1, '#7a6a5e');
  for (let r = 0; r < 23; r++) { // tejado por filas, con tejas alternas
    const half = Math.round(3 + r * 1.15), y = 2 + r;
    px(c - half, y, half * 2 + 1, 1, r % 3 === 2 ? '#3d6646' : '#4f7d57');
    if (r % 3 === 1) for (let x = c - half + (r % 2) * 2; x < c + half; x += 5) px(x, y, 1, 1, '#3d6646');
    px(c - half, y, 2, 1, '#6a9a6c');
  }
  px(c - 3, 1, 7, 2, '#3d6646'); px(2, 25, 53, 2, BEAM);
  px(c - 3, 12, 7, 6, '#5e432e'); px(c - 2, 13, 5, 4, '#f6d27e'); px(c, 13, 1, 4, '#5e432e'); px(c - 2, 15, 5, 1, '#5e432e');
  px(6, 27, 45, 30, WOOD);
  for (let k = 0, y = 29; y < 56; y += 4, k++) { px(6, y, 45, 1, WOOD_DARK); px(6, y + 1, 45, 1, WOOD_LIGHT); px(12 + (k * 17) % 30, y + 1, 1, 3, WOOD_DARK); }
  px(6, 27, 45, 2, BEAM); px(6, 27, 3, 30, BEAM); px(48, 27, 3, 30, BEAM); px(6, 27, 1, 30, BEAM_LIGHT);
  px(11, 33, 14, 13, '#5e432e'); px(12, 34, 12, 11, '#f6d27e'); px(12, 34, 5, 4, '#fbe7a8'); px(17, 34, 2, 11, '#5e432e'); px(12, 39, 12, 1, '#5e432e');
  px(12, 45, 12, 1, MOSS); px(13, 44, 2, 1, '#e8574a'); px(17, 44, 2, 1, '#f6e27a'); px(21, 44, 2, 1, '#f0a0c0'); px(11, 46, 14, 3, '#8a5f3e'); px(11, 46, 14, 1, '#a57348');
  px(30, 35, 14, 22, TRIM); px(31, 37, 12, 20, '#5e3f2a'); px(32, 36, 10, 1, '#5e3f2a');
  [34, 37, 40].forEach(x => px(x, 37, 1, 20, '#4a3121')); px(31, 40, 4, 1, '#2b2b30'); px(31, 51, 4, 1, '#2b2b30'); px(41, 47, 1, 2, '#e8c35a');
  px(25, 38, 5, 1, TRIM); px(26, 39, 3, 5, TRIM); px(27, 40, 1, 3, '#ffe9a0'); // farol
  px(4, 56, 49, 6, '#7d7f78'); px(4, 56, 49, 1, '#9a9c94'); px(4, 58, 49, 1, '#5f615b');
  for (let x = 6; x < 52; x += 7) { px(x, 56, 1, 2, '#5f615b'); px(x + 3, 59, 1, 3, '#5f615b'); }
  px(29, 56, 16, 2, '#8a8c84');
  px(50, 30, 7, 1, TRIM); px(51, 31, 1, 2, TRIM); px(55, 31, 1, 2, TRIM); px(49, 33, 9, 7, '#c9a26b'); px(49, 33, 9, 1, '#dcb880'); // letrero con olla
  px(51, 36, 5, 3, '#3d3d45'); px(50, 36, 1, 1, '#3d3d45'); px(56, 36, 1, 1, '#3d3d45'); px(52, 34, 1, 1, '#ffffff'); px(54, 34, 1, 1, '#ffffff');
});

const board = (f: number) => pixelSprite('board' + f, 44, 44, px => {
  px(4, 6, 4, 38, BEAM); px(4, 6, 1, 38, BEAM_LIGHT); px(36, 6, 4, 38, BEAM); px(36, 6, 1, 38, BEAM_LIGHT);
  px(0, 2, 44, 4, '#7a4f36'); px(1, 1, 42, 1, '#9a6a48'); px(0, 5, 44, 1, '#5e3c28'); for (let x = 3; x < 44; x += 5) px(x, 2, 1, 3, '#5e3c28');
  px(5, 8, 34, 24, BEAM_LIGHT); px(7, 10, 30, 20, '#b98a58'); for (let i = 0; i < 22; i++) px(8 + (i * 7) % 28, 11 + (i * 5) % 18, 1, 1, '#a7794b');
  px(9, 12, 9, 12, '#efe4c4'); [15, 17, 19].forEach(y => px(10, y, 7, 1, '#b5a582')); px(10, 21, 4, 1, '#b5a582'); px(13, 11, 2, 2, '#d6503f');
  px(20, 12, 8, 8, '#dfe6b8'); px(23, 13, 2, 4, '#d6503f'); px(23, 18, 2, 1, '#d6503f'); px(23, 11, 2, 1, '#3f7bd6');
  px(30, 11, 6, 14, '#efe4c4'); px(31, 13, 4, 3, '#7fa3b8'); px(31, 14, 2, 2, MOSS); px(31, 17, 4, 1, '#b5a582'); px(31, 19, 3, 1, '#b5a582'); px(32, 10, 2, 2, '#e8c35a');
  if (f === 0) px(20, 22, 7, 6, '#f2c6a0'); else { px(20, 22, 7, 4, '#f2c6a0'); px(21, 26, 6, 1, '#f2c6a0'); px(23, 27, 4, 1, '#f2c6a0'); } // nota que se levanta con el viento
  px(21, 24, 5, 1, '#c79a72'); px(22, 22, 2, 1, '#6fbf73');
  px(8, 34, 28, 2, WOOD_DARK); px(40, 6, 1, 3, TRIM); px(39, 9, 3, 4, TRIM); px(40, 10, 1, 2, '#ffe9a0');
});

const bench = () => pixelSprite('bench', 50, 30, px => {
  px(3, 17, 4, 13, BEAM); px(3, 17, 1, 13, BEAM_LIGHT); px(43, 17, 4, 13, BEAM); px(43, 17, 1, 13, BEAM_LIGHT); px(7, 24, 36, 2, '#5e432e');
  px(11, 19, 5, 5, '#7fa3b8'); px(11, 18, 5, 1, '#5b7d91'); px(12, 20, 1, 2, '#d8ecf5'); // frasco
  px(30, 20, 10, 4, '#b5473a'); px(30, 20, 10, 1, '#d0604f'); px(33, 19, 4, 1, '#3d3d45'); // caja de herramientas
  px(0, 12, 50, 5, '#a7794b'); px(0, 12, 50, 1, '#c49563'); px(0, 16, 50, 1, '#7d5733'); px(6, 14, 8, 1, '#93683f'); px(22, 13, 10, 1, '#93683f'); px(38, 14, 7, 1, '#93683f');
  px(7, 8, 15, 4, '#efe4c4'); px(5, 7, 2, 6, '#d9c9a0'); px(22, 7, 2, 6, '#d9c9a0'); px(9, 9, 10, 1, '#a89a76'); px(9, 11, 7, 1, '#a89a76'); // pergamino
  px(25, 8, 4, 4, '#2f3b55'); px(26, 7, 2, 1, '#2f3b55'); px(25, 8, 1, 2, '#5a6a8f'); px(27, 2, 2, 5, '#f4f4f0'); px(28, 0, 2, 3, '#ffffff'); px(26, 3, 1, 2, '#dcdcd4'); // tintero y pluma
  px(31, 10, 8, 2, BEAM_LIGHT); px(38, 7, 3, 5, '#8c939a'); px(38, 7, 3, 1, '#b5bcc2'); // martillo
  px(43, 10, 5, 2, '#b0864a'); px(44, 4, 3, 6, '#f0e6d0'); px(46, 6, 1, 2, '#e2d6bc'); px(45, 3, 1, 1, '#3d3d45'); // vela
});

const fireBase = () => pixelSprite('fireBase', 40, 16, px => {
  for (let i = 0; i <= 20; i++) { px(9 + i, 12 - i * .33, 3, 3, '#6e4a30'); px(30 - i, 12 - i * .33, 3, 3, '#5a3a24'); }
  px(8, 11, 3, 3, '#c9a26b'); px(9, 12, 1, 1, '#a07d4e'); px(31, 11, 3, 3, '#c9a26b'); px(32, 12, 1, 1, '#a07d4e');
  px(15, 8, 10, 3, '#e0743c'); px(17, 8, 6, 2, '#ffb04a');
  for (let k = 0; k < 8; k++) { const x = 0 + k * 5, y = 11 + (k % 2); px(x, y, 5, 4, '#8a8d86'); px(x, y, 5, 1, '#a9aca4'); px(x, y + 3, 5, 1, '#666961'); }
});
const flame = (f: number) => pixelSprite('flame' + f, 18, 24, px => {
  for (let x = 0; x < 18; x++) {
    const dx = Math.abs(x - 8.5) / 9, h = Math.max(0, (1 - dx * dx) * (17 + 5 * Math.sin(f * 1.9 + x * 1.7)) + 3 * Math.sin(f * 2.7 + x * .9)), top = 24 - Math.round(h);
    for (let y = top; y < 24; y++) { const k = (y - top) / Math.max(1, h); px(x, y, 1, 1, k < .25 ? '#e0582c' : k < .55 ? '#f39a3a' : k < .8 ? '#ffd76a' : '#fff3c4'); }
  }
  px(3 + (f * 5) % 11, 2 + f % 3, 1, 2, '#f39a3a');
}, '#8a2e1a');
const seat = () => pixelSprite('seat', 22, 7, px => {
  px(2, 1, 20, 6, '#6e4a30'); px(2, 1, 20, 1, '#8a5f3e'); px(5, 3, 6, 1, '#5a3a24'); px(13, 4, 5, 1, '#5a3a24');
  px(0, 1, 4, 6, '#c9a26b'); px(1, 2, 2, 4, '#a07d4e'); px(1, 3, 1, 2, '#c9a26b');
});

const RUNES: [number, number][] = [[7, 30], [7, 42], [41, 30], [41, 42]];
const portal = () => pixelSprite('portal', 52, 64, px => {
  const cx = 25.5, cy = 22;
  for (let y = 0; y <= cy; y++) for (let x = 0; x < 52; x++) { // arco de dovelas
    const d = Math.hypot(x + .5 - cx, y + .5 - cy);
    if (d < 13 || d > 21) continue;
    const a = (Math.atan2(y + .5 - cy, x + .5 - cx) + Math.PI) / (Math.PI / 7);
    px(x, y, 1, 1, a % 1 < .12 || Math.abs(d - 17.5) < .4 ? MORTAR : d < 14 ? STONE_HI : Math.floor(a) % 2 ? STONE_LIGHT : STONE);
  }
  for (const x0 of [5, 39]) { // columnas de bloques
    px(x0, 22, 8, 34, STONE);
    for (let k = 0; k < 6; k++) { const y = 22 + k * 6; px(x0, y, 8, 1, MORTAR); px(x0 + (k % 2 ? 5 : 2), y, 1, 6, MORTAR); px(x0 + 1, y + 1, 3, 2, STONE_LIGHT); }
    px(x0, 22, 1, 34, STONE_HI);
  }
  RUNES.forEach(([x, y]) => { px(x + 1, y, 1, 5, '#55507a'); px(x, y + 1, 3, 1, '#55507a'); px(x, y + 3, 3, 1, '#55507a'); });
  px(22, 0, 8, 9, '#9aa197'); px(22, 0, 8, 1, '#b9beb4'); px(24, 3, 4, 4, '#7d5bd6'); px(24, 3, 2, 2, '#c9b6ff');
  px(5, 22, 3, 2, MOSS); px(42, 22, 4, 2, MOSS); px(8, 10, 3, 2, MOSS); px(38, 7, 4, 2, '#6a9b55'); px(13, 13, 1, 5, '#4b7d48'); px(37, 12, 1, 4, '#4b7d48');
  px(3, 56, 46, 3, '#8a908a'); px(3, 56, 46, 1, STONE_HI); px(0, 59, 52, 5, '#7f857f'); px(0, 59, 52, 1, '#9aa197'); [12, 26, 40].forEach(x => px(x, 59, 1, 5, MORTAR));
});

export function drawStations(ctx: CanvasRenderingContext2D, t: number, rect: Rect, snowy = false) {
  // Cocina: casa con ventana cálida, farol y humo en la chimenea.
  const h = blit(ctx, house(), 105, BASE);
  const [wx, wy] = h(18, 40); glow(ctx, wx, wy, 34 + Math.sin(t * 5) * 2, '#ffd27a33');
  const [lx, ly] = h(27, 41); glow(ctx, lx, ly, 14 + Math.sin(t * 9) * 2, '#ffe9a066');
  const [sx, sy] = h(41, 0);
  if (snowy) { // nieve sobre el tejado y carámbanos en el alero
    for (let r = 0; r < 7; r++) { const half = Math.round(3 + r * 1.15), [x, y] = h(28 - half, 2 + r); rect(x, y - 2, (half * 2 + 1) * 2, 2, r === 6 ? '#dbe7f2' : '#f4f8fc'); }
    const [ex, ey] = h(2, 27); rect(ex, ey - 2, 106, 2, '#f4f8fc');
    for (let i = 0; i < 9; i++) rect(ex + 6 + i * 11, ey, 2, 2 + (i * 3) % 5 * 2, '#cfe6f5');
  }
  for (let i = 0; i < 6; i++) { const k = (t * .45 + i / 6) % 1, s = 4 + k * 10; rect(sx + Math.sin(k * 6 + i) * 5 + k * 16 - s / 2, sy - k * 75, s, s, '#d9dccf' + alpha((1 - k) * .45)); }
  // Tablón de misiones, con una nota que aletea.
  const b = blit(ctx, board(Math.sin(t * 3) > .6 ? 1 : 0), 285, BASE);
  const [bx, by] = b(40, 10); glow(ctx, bx, by, 12, '#ffe9a055');
  if (snowy) { const [x, y] = b(0, 0); rect(x, y, 88, 4, '#f4f8fc'); }
  // Taller: mesa de trabajo con vela encendida.
  const w = blit(ctx, bench(), 475, BASE);
  if (snowy) { const [x, y] = w(0, 11); rect(x, y, 100, 2, '#f4f8fc'); }
  const [cx, cy] = w(45, 1), fl = Math.round(Math.sin(t * 13) + Math.sin(t * 7));
  glow(ctx, cx, cy, 16, '#ffd27a55'); rect(cx - 2, cy - 4 - fl, 4, 6 + fl, '#f39a3a'); rect(cx, cy - 6 - fl, 2, 4, '#ffd76a');
  // Fogata: piedras y troncos fijos, llama en seis cuadros, brillo y chispas.
  blit(ctx, seat(), 715, BASE);
  ctx.fillStyle = '#ffd78a14'; ctx.beginPath(); ctx.arc(660, 380, 48 + Math.sin(t * 9) * 4, 0, Math.PI * 2); ctx.fill();
  blit(ctx, fireBase(), 660, BASE);
  blit(ctx, flame(Math.floor(t * 10) % 6), 660, BASE - 12);
  for (let i = 0; i < 9; i++) { const k = (t * .8 + i * .137) % 1; rect(660 + Math.sin(t * 3 + i * 2) * 10 * k + (i % 3 - 1) * 4, 362 - k * 85, 2, 2, (k < .5 ? '#ffd27a' : '#e88a4a') + alpha(1 - k)); }
  // Portal: remolino animado detrás del arco de piedra, runas y gema que laten.
  const ps = portal(), at = place(ps, 855, BASE), [ox, oy] = at(25.5, 22), [, ob] = at(0, 56);
  ctx.save(); ctx.beginPath(); ctx.arc(ox, oy, 26, Math.PI, 0); ctx.lineTo(ox + 26, ob); ctx.lineTo(ox - 26, ob); ctx.closePath(); ctx.clip();
  const g = ctx.createLinearGradient(0, oy - 26, 0, ob); g.addColorStop(0, '#3a2a7a'); g.addColorStop(1, '#1b1240'); ctx.fillStyle = g; ctx.fillRect(ox - 26, oy - 26, 52, ob - oy + 26);
  const vy = oy + 20; glow(ctx, ox, vy, 30 + Math.sin(t * 2) * 4, '#b98cff55');
  for (let i = 0; i < 70; i++) { const a = -t * 2.2 + i * .42, r = i / 70 * 34; rect(ox + Math.cos(a) * r, vy + Math.sin(a) * r * 1.3, 2, 2, ['#c9b6ff', '#7be0ff', '#8d6bff'][i % 3] + alpha(1 - i / 90)); }
  rect(ox - 2, vy - 2, 4, 4, '#ffffff');
  ctx.restore();
  blit(ctx, ps, 855, BASE);
  RUNES.forEach(([x, y], i) => { const [rx, ry] = at(x, y), c = '#9fe7ff' + alpha(.35 + .65 * (Math.sin(t * 2 + i * 1.3) * .5 + .5)); rect(rx + 2, ry, 2, 10, c); rect(rx, ry + 2, 6, 2, c); rect(rx, ry + 6, 6, 2, c); });
  const [gx, gy] = at(26, 5); glow(ctx, gx, gy, 12 + Math.sin(t * 3) * 3, '#c9b6ff88');
}
