import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader';
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';
import { atender } from './trabajador';
import { leerDificil, tiraNitida } from './barras-motor';

const listo = prepareZXingModule({ overrides: { locateFile: (p, pre) => (p.endsWith('.wasm') ? wasmUrl : pre + p) }, fireImmediately: true });
const BASE = { formats: ['EAN13', 'EAN8', 'UPCA', 'UPCE', 'Code128', 'Code39', 'Code93', 'ITF', 'Codabar', 'QRCode', 'DataMatrix'], tryHarder: true, tryRotate: true, tryInvert: true, tryDownscale: true, maxNumberOfSymbols: 1 };

// Estira el contraste: rescata códigos con poca luz, brillo o impresión gastada.
function contraste(img) {
  const d = img.data, h = new Uint32Array(256), n = d.length / 4;
  const g = new Uint8Array(n);
  for (let i = 0; i < n; i++) { g[i] = (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) >> 8; h[g[i]]++; }
  let a = 0, b = 255;
  for (let s = 0; a < 254 && (s += h[a]) < n * 0.03;) a++;
  for (let s = 0; b > a + 1 && (s += h[b]) < n * 0.03;) b--;
  for (let i = 0; i < n; i++) { const v = Math.max(0, Math.min(255, (g[i] - a) * 255 / (b - a))); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; }
  return img;
}

// El lector da la línea por donde leyó, no el dibujo. Acá se mide la inclinación real de las barras
// y hasta dónde llegan, para que el contorno calce justo.
function cenir(img, p) {
  const { data: d, width: w, height: h } = img;
  const g = (x, y) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= w || y >= h) return 0; const k = (y * w + x) * 4; return d[k] + d[k + 1] * 2 + d[k + 2]; };
  const ix = (p[0].x + p[3].x) / 2, iy = (p[0].y + p[3].y) / 2, fx = (p[1].x + p[2].x) / 2, fy = (p[1].y + p[2].y) / 2;
  const cx = (ix + fx) / 2, cy = (iy + fy) / 2, largo = Math.hypot(fx - ix, fy - iy);
  if (largo < 20) return p;
  let xx = 0, yy = 0, xy = 0;
  for (let a = -20; a <= 20; a++) for (let b = -10; b <= 10; b++) {
    const s = a * largo / 60, t = b * largo / 160, ex = (fx - ix) / largo, ey = (fy - iy) / largo;
    const x = cx + ex * s - ey * t, y = cy + ey * s + ex * t, gx = g(x + 1, y) - g(x - 1, y), gy = g(x, y + 1) - g(x, y - 1);
    xx += gx * gx; yy += gy * gy; xy += gx * gy;
  }
  const ang = Math.atan2(2 * xy, xx - yy) / 2;
  let ux = Math.cos(ang), uy = Math.sin(ang), ancho = (fx - ix) * ux + (fy - iy) * uy;
  if (ancho < 0) { ux = -ux; uy = -uy; ancho = -ancho; }
  if (ancho < largo * 0.5) return p;
  const actividad = t => { let s = 0, antes = null; for (let k = -60; k <= 60; k++) { const q = k * ancho / 150, v = g(cx + ux * q - uy * t, cy + uy * q + ux * t); if (antes !== null) s += Math.abs(v - antes); antes = v; } return s; };
  const ref = actividad(0) * 0.4, paso = Math.max(1, ancho / 80);
  const hasta = l => { let t = 0; while (t < ancho && (actividad((t + paso) * l) > ref || actividad((t + paso * 2) * l) > ref)) t += paso; return t * l; };
  const arriba = hasta(-1), abajo = hasta(1);
  return [[-1, arriba], [1, arriba], [1, abajo], [-1, abajo]].map(([l, t]) => ({ x: cx + ux * l * ancho / 2 - uy * t, y: cy + uy * l * ancho / 2 + ux * t }));
}

// Empareja la luz: cada zona se compara con el blanco que tiene cerca. Saca sombras y reflejos suaves.
function aplanar(img) {
  const { data: d, width: w, height: h } = img, B = 24, bw = Math.ceil(w / B), bh = Math.ceil(h / B);
  const max = new Uint8Array(bw * bh), g = new Uint8Array(w * h), sal = new ImageData(w, h), a = new Uint32Array(sal.data.buffer);
  for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k++) {
    g[k] = (d[k * 4] * 77 + d[k * 4 + 1] * 150 + d[k * 4 + 2] * 29) >> 8;
    const b = Math.floor(y / B) * bw + Math.floor(x / B); if (g[k] > max[b]) max[b] = g[k];
  }
  const luz = (x, y) => max[Math.max(0, Math.min(bh - 1, y)) * bw + Math.max(0, Math.min(bw - 1, x))];
  for (let y = 0, k = 0; y < h; y++) {
    const fy = y / B - 0.5, y0 = Math.floor(fy), ty = fy - y0;
    for (let x = 0; x < w; x++, k++) {
      const fx = x / B - 0.5, x0 = Math.floor(fx), tx = fx - x0;
      const m = (luz(x0, y0) * (1 - tx) + luz(x0 + 1, y0) * tx) * (1 - ty) + (luz(x0, y0 + 1) * (1 - tx) + luz(x0 + 1, y0 + 1) * tx) * ty;
      const v = Math.min(255, g[k] * 255 / Math.max(24, m)) | 0;
      a[k] = 0xff000000 | v << 16 | v << 8 | v;
    }
  }
  return sal;
}

// Gira la imagen sobre su centro. Los códigos torcidos o vistos de costado no se cruzan con líneas rectas.
function girar(img, ang) {
  const { data, width: w, height: h } = img, sal = new ImageData(w, h);
  const de = new Uint32Array(data.buffer, data.byteOffset, w * h), a = new Uint32Array(sal.data.buffer).fill(0xff808080);
  const c = Math.cos(ang), s = Math.sin(ang), mx = w / 2, my = h / 2;
  const origen = (x, y) => ({ x: mx + (x - mx) * c - (y - my) * s, y: my + (x - mx) * s + (y - my) * c });
  for (let y = 0; y < h; y++) {
    const o = origen(0, y);
    for (let x = 0; x < w; x++) {
      const u = Math.round(o.x + x * c), v = Math.round(o.y + x * s);
      if (u >= 0 && v >= 0 && u < w && v < h) a[y * w + x] = de[v * w + u];
    }
  }
  return { img: sal, origen };
}

atender(async ({ img, reforzar }) => {
  await listo;
  if (!img) return null;
  const leer = async (i, extra) => (await readBarcodes(i, { ...BASE, ...extra })).find(x => x.isValid && x.text);
  const dar = (x, dudoso) => ({ texto: x.text, formato: x.format, dudoso, puntos: x.position && [x.position.topLeft, x.position.topRight, x.position.bottomRight, x.position.bottomLeft] });
  const i = new ImageData(img.data, img.width, img.height);
  let r = await leer(i);
  // El QR de la página del fabricante no sirve si al lado está el código de barras.
  if (r && /^https?:/i.test(r.text)) r = await leer(i, { formats: BASE.formats.filter(f => f !== 'QRCode') }) || r;
  if (r) { const x = dar(r); return { ...x, puntos: x.puntos && !/QR|Matrix/i.test(r.format) ? cenir(i, x.puntos) : x.puntos }; }
  if (!reforzar) return null;
  const parejo = aplanar(i);
  r = await leer(parejo);
  if (r) { const x = dar(r); return { ...x, puntos: x.puntos && !/QR|Matrix/i.test(r.format) ? cenir(i, x.puntos) : x.puntos }; }
  for (const ang of [0.38, -0.38]) {
    const g = girar(parejo, ang);
    r = await leer(g.img, { tryInvert: false });
    if (r) { const x = dar(r); return { ...x, puntos: x.puntos?.map(q => g.origen(q.x, q.y)) }; }
  }
  // Lo difícil: borroso, movido, torcido, con sombra o gastado.
  const d = leerDificil(i);
  if (d.texto) return { texto: d.texto, formato: 'EAN13', dudoso: true, puntos: d.puntos };
  for (const t of d.tiras) {
    for (const fuerza of [1.5, 4]) {
      const n = tiraNitida(t, fuerza);
      r = await leer(new ImageData(n.data, n.width, n.height), { tryRotate: false });
      if (r) return { ...dar(r, true), puntos: t.puntos };
    }
  }
  r = await leer(contraste(i), { binarizer: 'GlobalHistogram' });
  return r ? dar(r, true) : null;
});
