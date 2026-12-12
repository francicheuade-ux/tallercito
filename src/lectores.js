// Lectores para el escáner: códigos de barras y patentes.
// Se cargan recién cuando se usan, para que la app abra rápido.

const FORMATOS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'code_93', 'itf', 'codabar', 'qr_code', 'data_matrix'];

let detector = null;
export async function lectorDeCodigos() {
  if (detector) return detector;
  // En Android, Chrome trae su propio lector (el más rápido). En iPhone y el resto, uno en WebAssembly.
  if ('BarcodeDetector' in window) {
    try {
      const soportados = await window.BarcodeDetector.getSupportedFormats();
      const usar = FORMATOS.filter(f => soportados.includes(f));
      if (usar.length) { detector = new window.BarcodeDetector({ formats: usar }); return detector; }
    } catch { /* sigue con el alternativo */ }
  }
  const { BarcodeDetector } = await import('barcode-detector/ponyfill');
  detector = new BarcodeDetector({ formats: FORMATOS });
  return detector;
}

let ocr = null;
async function lectorDeTexto() {
  if (ocr) return ocr;
  const { createWorker, PSM } = await import('tesseract.js');
  ocr = await createWorker('eng');
  await ocr.setParameters({ tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', tessedit_pageseg_mode: PSM.SINGLE_LINE });
  return ocr;
}

export async function soltarLectorDeTexto() {
  if (ocr) { await ocr.terminate(); ocr = null; }
}

// Confusiones típicas entre letras y números en una patente.
const A_LETRA = { 0: 'O', 1: 'I', 2: 'Z', 4: 'A', 5: 'S', 6: 'G', 7: 'T', 8: 'B' };
const A_NUMERO = { O: '0', D: '0', Q: '0', U: '0', I: '1', L: '1', J: '1', Z: '2', A: '4', S: '5', G: '6', T: '7', B: '8' };

// Devuelve la patente corregida y cuántos caracteres hubo que cambiar.
const ajustar = (txt, molde) => {
  let r = '', cambios = 0;
  for (let i = 0; i < molde.length; i++) {
    const c = txt[i];
    const ok = molde[i] === 'L' ? /[A-Z]/.test(c) : /\d/.test(c);
    const nuevo = ok ? c : (molde[i] === 'L' ? A_LETRA[c] : A_NUMERO[c]);
    if (!nuevo) return null;
    if (!ok) cambios++;
    r += nuevo;
  }
  return { p: r, cambios };
};

// Busca una patente argentina (AA 123 BB o ABC 123) dentro de un texto leído.
export function patentesEn(texto) {
  const t = (texto || '').toUpperCase()
    .replace(/REP[UÚ]BLICA|ARGENTINA|MERCOSUR|\bARG\b/g, ' ')
    .replace(/[^A-Z0-9]/g, '');
  const candidatas = new Map();
  ['LLNNNLL', 'LLLNNN'].forEach((molde, orden) => {
    for (let i = 0; i + molde.length <= t.length; i++) {
      const a = ajustar(t.slice(i, i + molde.length), molde);
      // Más de dos correcciones ya no es confiable.
      if (a && a.cambios <= 2) {
        const puntaje = a.cambios * 10 + orden;
        if (!candidatas.has(a.p) || candidatas.get(a.p) > puntaje) candidatas.set(a.p, puntaje);
      }
    }
  });
  return [...candidatas.entries()].sort((a, b) => a[1] - b[1]).map(([p]) => p);
}

// Lee la zona central del video (donde está el marco) y devuelve patentes posibles.
export async function leerPatente(video) {
  const w = video.videoWidth, h = video.videoHeight;
  if (!w || !h) return [];
  const cw = Math.round(w * 0.8), ch = Math.round(h * 0.32);
  const lienzo = document.createElement('canvas');
  lienzo.width = cw; lienzo.height = ch;
  const ctx = lienzo.getContext('2d', { willReadFrequently: true });
  ctx.filter = 'grayscale(1) contrast(1.6)';
  ctx.drawImage(video, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, cw, ch);
  const lector = await lectorDeTexto();
  const { data } = await lector.recognize(lienzo);
  return patentesEn(data.text);
}
