import { outline } from '../pixel';
export type AvatarGender = 'MALE' | 'FEMALE';

export interface Avatar {
  gender: AvatarGender;
  shirtColor: string;
  pantsColor: string;
  hairColor: string;
  /** Artículos de la tienda que lleva puestos (IDs del servidor, p. ej. DINO_COSTUME). */
  items?: string[];
}

export const DEFAULT_AVATAR: Avatar = { gender: 'MALE', shirtColor: '#e3a35c', pantsColor: '#203441', hairColor: '#283f3c' };

export const SHIRT_COLORS = ['#e3a35c', '#d9675b', '#5b8fd9', '#6fbf73', '#9b6fd1', '#f2d16b', '#f0f0e6', '#3a3a44'];
export const PANTS_COLORS = ['#203441', '#4a5d8a', '#5c4632', '#3d5a3d', '#7a2f3b', '#2b2b2b', '#c9b38a', '#8a8f99'];
export const HAIR_COLORS = ['#283f3c', '#1c1a18', '#5a3a22', '#a8642c', '#e0c069', '#c4452f', '#d9d4cc', '#7b5cc4'];

const HEX = /^#[0-9a-f]{6}$/i;

export function normalizeAvatar(value: unknown): Avatar {
  const v = (value ?? {}) as Partial<Avatar>;
  return {
    gender: v.gender === 'FEMALE' ? 'FEMALE' : 'MALE',
    shirtColor: typeof v.shirtColor === 'string' && HEX.test(v.shirtColor) ? v.shirtColor.toLowerCase() : DEFAULT_AVATAR.shirtColor,
    pantsColor: typeof v.pantsColor === 'string' && HEX.test(v.pantsColor) ? v.pantsColor.toLowerCase() : DEFAULT_AVATAR.pantsColor,
    hairColor: typeof v.hairColor === 'string' && HEX.test(v.hairColor) ? v.hairColor.toLowerCase() : DEFAULT_AVATAR.hairColor,
    items: Array.isArray(v.items) ? v.items.filter((item): item is string => typeof item === 'string') : [],
  };
}

/** Aspecto completo del usuario: colores elegidos más la ropa de la tienda que lleva puesta. */
export function avatarOf(user: { avatar?: Avatar; equippedItems?: string[] }): Avatar {
  return normalizeAvatar({ ...user.avatar, items: user.equippedItems ?? user.avatar?.items ?? [] });
}

/** Oscurece (amount < 0) o aclara (amount > 0) un color hex. */
export function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const channel = (c: number) => Math.max(0, Math.min(255, Math.round(amount < 0 ? c * (1 + amount) : c + (255 - c) * amount)));
  const r = channel(n >> 16), g = channel((n >> 8) & 255), b = channel(n & 255);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

const SKIN = '#edc493', SKIN_DARK = '#d4a676', SHOES = '#1b2830', EYES = '#263a35', OUTLINE = '#1c1b29';
const BAG = '#5b7a53', BAG_LIGHT = '#6f9466', BAG_DARK = '#46613f';
// Colores de la ropa de la tienda.
const DINO = '#5fae4f', DINO_LIGHT = '#7cc46a', DINO_DARK = '#3f7f35', DINO_BELLY = '#d3e8a4', DINO_SPIKE = '#f0a830';
const STAR = '#f2c94c', CAP = '#d64541';

/** Estado de movimiento para animar al personaje en el mundo. */
export type Motion = { time: number; walking: boolean; airborne: boolean; land: number; vy?: number };

// El personaje se dibuja en una rejilla de pixel art (SW x SH celdas) con contorno automático;
// cada celda ocupa 2 px a escala 1. Los pies tocan el suelo en la fila FOOT.
const SW = 26, SH = 31, ANCHOR_X = 12, FOOT = 28, CELL = 2;
type P = [number, number];
type Pose = { by: number; lean: number; feet: [P, P]; hands: [P, P]; hair: number; blink: boolean };

function idle(f: number, blink: boolean): Pose {
  const by = f >= 2 ? 1 : 0; // respiración: baja una celda en dos de los cuatro cuadros
  return { by, lean: 0, feet: [[10.5, 26], [14, 26]], hands: [[8.5, 18 + by], [16.5, 18 + by]], hair: f === 3 ? 1 : 0, blink };
}

/** Elige el cuadro de animación: ciclos cuantizados como en una hoja de sprites. */
function choosePose(m?: Motion): { key: string; pose: Pose } {
  if (!m) return { key: 'idle0', pose: idle(0, false) };
  const t = m.time, blink = t % 3.6 < .13;
  if (m.land > .3) return { key: 'land' + blink, pose: { by: 2, lean: 1, feet: [[9, 26], [15.5, 26]], hands: [[8, 17], [17, 16]], hair: 1, blink } };
  if (m.airborne && (m.vy ?? 0) < 0) return { key: 'rise', pose: { by: 0, lean: 0, feet: [[10, 25], [15.5, 22.5]], hands: [[6.5, 16], [18.5, 6]], hair: 1, blink: false } };
  if (m.airborne) return { key: 'fall', pose: { by: 0, lean: 0, feet: [[10, 26], [14.5, 25.5]], hands: [[6, 13], [19, 12]], hair: -1, blink: false } };
  if (m.walking) {
    const f = Math.floor(t * 14) % 8, p = f / 8;
    const foot = (q: number): P => q < .5 ? [15.5 - q * 14, 26] : [8.5 + (q - .5) * 14, 26 - Math.sin((q - .5) * 2 * Math.PI) * 2.5];
    const front = foot(p), back = foot((p + .5) % 1);
    const by = Math.round((Math.cos(4 * Math.PI * p) + 1) / 2); // abajo al apoyar, arriba al pasar
    // Cada brazo se balancea al revés que la pierna de su lado.
    const hand = (sx: number, footX: number): P => [sx - (footX - 12) + .5, 18 + by - Math.abs(footX - 12) * .25];
    return { key: 'walk' + f + blink, pose: { by, lean: 1, feet: [back, front], hands: [hand(9, back[0]), hand(15.5, front[0])], hair: f % 4 < 2 ? 0 : 1, blink } };
  }
  const f = Math.floor(t * 3) % 4;
  return { key: 'idle' + f + blink, pose: idle(f, blink) };
}

/** Rodilla o codo por cinemática inversa de dos segmentos; `forward` dobla hacia delante (+x). */
function joint(a: P, b: P, len: number, forward: boolean): P {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.max(.001, Math.hypot(dx, dy));
  const half = Math.min(d, 2 * len - .01) / 2, rise = Math.sqrt(Math.max(0, len * len - half * half));
  let nx = -dy / d, ny = dx / d;
  if ((nx > 0) !== forward) { nx = -nx; ny = -ny; }
  return [a[0] + dx / 2 + nx * rise, a[1] + dy / 2 + ny * rise];
}

function paint(avatar: Avatar, pose: Pose): HTMLCanvasElement {
  const canvas = document.createElement('canvas'); canvas.width = SW; canvas.height = SH;
  let g = canvas.getContext('2d')!; // px() pinta en g; se cambia para la capa del brazo cercano
  const px = (x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const seg = (a: P, b: P, w: number, c: string) => { // segmento grueso, celda a celda
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]))));
    for (let i = 0; i <= n; i++) px(a[0] + (b[0] - a[0]) * i / n - Math.floor(w / 2), a[1] + (b[1] - a[1]) * i / n - Math.floor(w / 2), w, w, c);
  };
  const female = avatar.gender === 'FEMALE', { by, lean } = pose;
  const worn = new Set(avatar.items ?? []), dino = worn.has('DINO_COSTUME');
  const shirt = dino ? DINO : worn.has('STAR_SHIRT') ? '#2b3a6b' : worn.has('EXPLORER_JACKET') ? '#a0703a' : avatar.shirtColor;
  const shirtDark = shade(shirt, -.22), shirtLight = shade(shirt, .18);
  const pants = dino ? shade(DINO, -.12) : worn.has('DENIM_PANTS') ? '#4677b5' : avatar.pantsColor, pantsDark = shade(pants, -.3);
  const hair = avatar.hairColor, hairDark = shade(hair, -.28), hairLight = shade(hair, .25);
  const hipB: P = [11, 18 + by], hipF: P = [13, 18 + by];
  const shB: P = [9 + lean, 12 + by], shF: P = [15 + lean, 12 + by];
  const hx = 7 + lean, hy = 2 + by;
  const leg = (hip: P, foot: P, c: string, shoe: string) => {
    const knee = joint(hip, foot, 4.6, true);
    seg(hip, knee, 3, c); seg(knee, foot, 3, c);
    px(foot[0] - 1, foot[1], 4, 2, shoe); px(foot[0] + 2, foot[1] + 1, 1, 1, shoe);
  };
  const arm = (sh: P, hand: P, sleeve: string, skin: string) => {
    const elbow = joint(sh, hand, 3.6, false);
    seg(sh, elbow, 2, sleeve); seg(elbow, hand, 2, skin); px(hand[0] - 1, hand[1] - 1, 2, 2, skin);
  };
  // De atrás hacia delante: coleta, brazo y pierna lejanos, mochila, torso, pierna cercana, cabeza, brazo cercano.
  if (female) { px(hx - 2, hy + 3 + pose.hair, 3, 8, hairDark); px(hx - 2, hy + 3 + pose.hair, 2, 7, hair); px(hx - 1, hy + 2, 2, 1, '#e05a7a'); }
  arm(shB, pose.hands[0], shade(shirt, -.38), SKIN_DARK);
  leg(hipB, pose.feet[0], pantsDark, shade(SHOES, -.2));
  if (dino) { // cola en lugar de la mochila
    px(3 + lean, 15 + by, 6, 3, DINO); px(1 + lean, 17 + by, 3, 2, DINO); px(0 + lean, 18 + by, 2, 1, DINO_DARK);
    px(4 + lean, 14 + by, 1, 1, DINO_SPIKE); px(2 + lean, 16 + by, 1, 1, DINO_SPIKE);
  } else { px(5 + lean, 12 + by, 4, 6, BAG); px(5 + lean, 12 + by, 4, 1, BAG_LIGHT); px(6 + lean, 15 + by, 2, 1, BAG_DARK); }
  px(8 + lean / 2, 11 + by, 8, 7, shirt); px(8 + lean / 2, 11 + by, 1, 7, shirtDark); px(14 + lean / 2, 12 + by, 1, 5, shirtLight);
  px(11 + lean, 11 + by, 3, 1, dino ? DINO : SKIN);
  if (!dino) px(9 + lean, 12 + by, 1, 4, BAG_DARK); // cuello y correa
  if (dino) { px(11 + lean / 2, 13 + by, 3, 4, DINO_BELLY); px(7 + lean / 2, 12 + by, 1, 1, DINO_SPIKE); px(7 + lean / 2, 15 + by, 1, 1, DINO_SPIKE); }
  else if (worn.has('STAR_SHIRT')) { px(12 + lean / 2, 13 + by, 1, 3, STAR); px(11 + lean / 2, 14 + by, 3, 1, STAR); }
  else if (worn.has('EXPLORER_JACKET')) {
    px(8 + lean / 2, 11 + by, 8, 1, shade(shirt, -.35)); px(12 + lean / 2, 12 + by, 1, 5, '#e8d9b0');
    px(9 + lean / 2, 15 + by, 2, 1, shirtDark); px(14 + lean / 2, 15 + by, 2, 1, shirtDark);
  }
  if (female) { px(7 + lean / 2, 16 + by, 10, 2, shirt); px(7 + lean / 2, 17 + by, 10, 1, shirtDark); }
  else px(8 + lean / 2, 17 + by, 8, 1, shade(pants, -.2));
  px(9, 18 + by, 6, 1, pants);
  leg(hipF, pose.feet[1], pants, SHOES);
  px(hx + 1, hy, 8, 9, SKIN); px(hx, hy + 1, 10, 7, SKIN); px(hx + 2, hy + 8, 6, 1, SKIN_DARK); px(hx + 3, hy + 5, 1, 2, SKIN_DARK);
  px(hx + 7, hy + (pose.blink ? 6 : 5), 1, pose.blink ? 1 : 2, EYES); px(hx + 6, hy + 3, 2, 1, hairDark); px(hx + 8, hy + 8, 1, 1, '#b5714f');
  px(hx, hy - 1, 10, 3, hair); px(hx + 1, hy - 2, 8, 1, hair); px(hx, hy + 2, 3, 4, hair); px(hx + 2, hy - 1, 4, 1, hairLight);
  if (female) { px(hx + 6, hy + 2, 4, 1, hair); px(hx + 9, hy + 2, 1, 3, hair); px(hx + 6, hy + 7, 1, 1, '#e89a8a'); px(hx - 1, hy + 1, 1, 4, hair); }
  else { px(hx + 7, hy + 2, 3, 1, hair); px(hx + 9, hy + 2, 1, 2, hair); px(hx + 3, hy - 3, 2, 1, hair); px(hx + 6, hy - 3 + (pose.hair > 0 ? 1 : 0), 1, 1, hair); }
  if (dino) { // capucha de dinosaurio: cubre el pelo y deja la cara al aire
    px(hx - 1, hy - 3, 12, 4, DINO); px(hx - 1, hy, 3, 8, DINO); px(hx - 1, hy + 7, 5, 2, DINO); px(hx + 9, hy, 2, 2, DINO);
    px(hx, hy - 3, 10, 1, DINO_LIGHT); px(hx - 1, hy + 1, 1, 6, DINO_DARK);
    for (let i = 0; i < 4; i++) px(hx + 3 + i * 2, hy + 1, 1, 1, '#f5f3e8'); // dientes en el borde
    px(hx + 1, hy - 5, 2, 2, DINO_SPIKE); px(hx + 4, hy - 5, 2, 2, DINO_SPIKE); px(hx + 7, hy - 4, 2, 1, DINO_SPIKE);
    px(hx - 3, hy + 2, 2, 2, DINO_SPIKE); px(hx - 3, hy + 5, 2, 2, DINO_SPIKE);
  } else if (worn.has('ADVENTURE_CAP')) {
    px(hx, hy - 3, 10, 4, CAP); px(hx + 1, hy - 4, 8, 1, CAP); px(hx + 2, hy - 3, 3, 1, shade(CAP, .25));
    px(hx + 8, hy + 1, 5, 1, shade(CAP, -.25)); px(hx + 4, hy - 5, 2, 1, shade(CAP, -.25));
  }
  outline(canvas, OUTLINE);
  // El brazo cercano va en su propia capa con un contorno más suave, para que se lea sobre el torso.
  const front = document.createElement('canvas'); front.width = SW; front.height = SH;
  const fg = front.getContext('2d')!, draw = g;
  g = fg; arm(shF, pose.hands[1], shirt, SKIN); g = draw;
  outline(front, shade(shirt, -.4));
  g.drawImage(front, 0, 0);
  return canvas;
}

const sprites = new Map<string, HTMLCanvasElement>();
function sprite(avatar: Avatar, key: string, pose: Pose) {
  const id = avatar.gender + avatar.shirtColor + avatar.pantsColor + avatar.hairColor + (avatar.items ?? []).join(',') + key;
  let s = sprites.get(id);
  if (!s) { if (sprites.size > 400) sprites.clear(); s = paint(avatar, pose); sprites.set(id, s); }
  return s;
}

/**
 * Dibuja al personaje en pixel art con los pies en (x, y); `direction` 1 = derecha, -1 = izquierda.
 * Con `motion` se anima: caminar (8 cuadros), respirar y parpadear, subir y caer en el salto, agacharse al aterrizar.
 * `_step` se conserva por compatibilidad con llamadas antiguas.
 */
export function drawCharacter(ctx: CanvasRenderingContext2D, x: number, y: number, avatar: Avatar, direction = 1, _step = 0, scale = 1, motion?: Motion) {
  const { key, pose } = choosePose(motion), u = CELL * scale;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(x), Math.round(y));
  if (!motion) { ctx.fillStyle = '#0d252755'; ctx.fillRect(-12 * scale, -2 * scale, 24 * scale, 4 * scale); }
  if (direction < 0) ctx.scale(-1, 1);
  ctx.drawImage(sprite(avatar, key, pose), -ANCHOR_X * u, -FOOT * u, SW * u, SH * u);
  ctx.restore();
}
