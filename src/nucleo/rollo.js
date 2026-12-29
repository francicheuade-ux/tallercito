// La etiqueta para la impresora portátil: un dibujo de 384 puntos de ancho (48 mm), que es lo que imprime
// en el rollo de 57 mm. El mismo dibujo se manda por Bluetooth o se comparte a la aplicación de la impresora.
import { abajoDe, matrizDe, prepararQR } from './etiquetas';

export const ANCHO = 384, ALTO = 176, CORTE = 20;
export const itemDe = (p, n) => ({ etiqueta: p.etiqueta, nombre: (p.name || '').trim(), lugar: abajoDe(p), n, ...(p.esLugar ? { grande: true } : {}) });

function renglones(g, texto, ancho, tope) {
  const l = [''];
  texto.split(/\s+/).forEach(palabra => {
    // Una palabra más ancha que la etiqueta se parte.
    while (palabra) {
      const junto = l.at(-1) ? `${l.at(-1)} ${palabra}` : palabra;
      if (g.measureText(junto).width <= ancho) { l[l.length - 1] = junto; return; }
      if (l.at(-1)) { l.push(''); continue; }
      let k = palabra.length; while (k > 1 && g.measureText(palabra.slice(0, k)).width > ancho) k--;
      l[l.length - 1] = palabra.slice(0, k); palabra = palabra.slice(k);
      if (palabra) l.push('');
    }
  });
  const s = l.filter(Boolean);
  if (s.length <= tope) return s;
  let u = s[tope - 1]; while (u && g.measureText(`${u}…`).width > ancho) u = u.slice(0, -1);
  return [...s.slice(0, tope - 1), `${u.trimEnd()}…`];
}

function una(g, it, y) {
  const { w, puntos } = matrizDe(it.etiqueta), k = Math.floor(152 / w), lado = w * k, x = lado + 22, ancho = ANCHO - x - 4;
  const arriba = y + Math.round((ALTO - lado) / 2);
  puntos.forEach(([a, b]) => g.fillRect(6 + a * k, arriba + b * k, k, k));
  // El nombre de un estante va más grande, para verlo de lejos.
  const paso = it.grande ? 41 : 30;
  g.font = `700 ${it.grande ? 38 : 27}px Arial, Helvetica, sans-serif`;
  const nombre = renglones(g, it.nombre, ancho, it.lugar || it.grande ? 3 : 4), alto = nombre.length * paso + 28 + (it.lugar ? 27 : 0);
  let t = y + Math.round((ALTO - alto) / 2) + (it.grande ? 32 : 23);
  nombre.forEach(r => { g.fillText(r, x, t); t += paso; });
  if (it.grande) t -= 7;
  g.font = '700 23px Arial, Helvetica, sans-serif';
  g.fillText(it.etiqueta, x, t + 1); t += 27;
  if (it.lugar) g.fillText(renglones(g, it.lugar, ancho, 1)[0], x, t + 1);
}

// Todas las etiquetas en una tira, con una línea de puntos para cortar entre una y otra.
export async function dibujar(items, zoom = 1) {
  const lista = items.flatMap(it => Array(it.n).fill(it));
  await prepararQR([...new Set(lista.map(it => it.etiqueta))]);
  const c = document.createElement('canvas');
  c.width = ANCHO * zoom; c.height = (lista.length * (ALTO + CORTE) - CORTE) * zoom;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.scale(zoom, zoom); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#000';
  lista.forEach((it, i) => {
    const y = i * (ALTO + CORTE);
    una(g, it, y);
    if (i < lista.length - 1) for (let x = 0; x < ANCHO; x += 12) g.fillRect(x, y + ALTO + CORTE / 2 - 1, 6, 2);
  });
  return c;
}

// Más largo que esto, el iPhone no lo puede dibujar en una sola imagen.
export const TOPE_COMPARTIR = 40;
// Devuelve false si la persona cerró la ventana de compartir sin elegir nada.
export async function compartir(items) {
  const c = await dibujar(items, 2);
  const blob = await new Promise((ok, mal) => c.toBlob(b => (b ? ok(b) : mal(new Error('No se pudo armar la imagen'))), 'image/png'));
  const archivo = new File([blob], items.length === 1 ? `${items[0].etiqueta}.png` : 'etiquetas.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [archivo] })) {
    try { await navigator.share({ files: [archivo] }); return true; } catch (e) { if (e.name === 'AbortError') return false; throw e; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = archivo.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  return true;
}
