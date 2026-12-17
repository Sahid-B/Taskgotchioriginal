// Pixel art: sprites pintados en una rejilla pequeña (1 celda = 2 px del mundo), con contorno automático y en caché.
export type Px = (x: number, y: number, w: number, h: number, c: string) => void;

/** Contorno: toda celda vacía que toca una celda pintada toma el color dado. */
export function outline(canvas: HTMLCanvasElement, color: string) {
  const w = canvas.width, h = canvas.height, g = canvas.getContext('2d')!, img = g.getImageData(0, 0, w, h), d = img.data, edge: number[] = [];
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) edge.push(y * w + x);
  const o = parseInt(color.slice(1), 16);
  for (const i of edge) { d[i * 4] = o >> 16; d[i * 4 + 1] = (o >> 8) & 255; d[i * 4 + 2] = o & 255; d[i * 4 + 3] = 255; }
  g.putImageData(img, 0, 0);
}

const cache = new Map<string, HTMLCanvasElement>();
/** Sprite de w x h celdas (más 1 celda de margen para el contorno). Sin `edge` no lleva contorno. */
export function pixelSprite(key: string, w: number, h: number, paint: (px: Px) => void, edge: string | null = '#1c1b29') {
  let c = cache.get(key);
  if (c) return c;
  c = document.createElement('canvas'); c.width = w + 2; c.height = h + 2;
  const g = c.getContext('2d')!;
  paint((x, y, ww, hh, col) => { g.fillStyle = col; g.fillRect(Math.round(x) + 1, Math.round(y) + 1, ww, hh); });
  if (edge) outline(c, edge);
  cache.set(key, c);
  return c;
}

/** Dibuja el sprite centrado en cx con la base en `bottom` (coordenadas del mundo) y devuelve su esquina. */
export function blit(ctx: CanvasRenderingContext2D, s: HTMLCanvasElement, cx: number, bottom: number) {
  const at = place(s, cx, bottom), [left, top] = at(-1, -1);
  ctx.drawImage(s, left, top, s.width * 2, s.height * 2);
  return at;
}
/** Convierte una celda del sprite (colocado como en blit) a coordenadas del mundo, sin dibujar. */
export function place(s: HTMLCanvasElement, cx: number, bottom: number) {
  const left = Math.round((cx - s.width) / 2) * 2, top = Math.round((bottom - s.height * 2) / 2) * 2;
  return (sx: number, sy: number): [number, number] => [left + (sx + 1) * 2, top + (sy + 1) * 2];
}
