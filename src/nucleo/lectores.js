// Lectores del escáner: códigos de barras y patentes, cada uno en su propio worker.
import { trabajador } from './trabajador';
import { capturar, deFoto } from './camara';
import { normalizarPatente, esPagina } from './reglas';

const codigos = trabajador(() => new Worker(new URL('./codigos.worker.js', import.meta.url), { type: 'module' }));
const patentes = trabajador(() => new Worker(new URL('./patentes.worker.js', import.meta.url), { type: 'module' }));
const enviar = (w, img, extra) => w.pedir({ img: { data: img.data, width: img.width, height: img.height }, ...extra }, [img.data.buffer]);

export const prepararCodigos = () => codigos.pedir({});
export const prepararPatentes = () => patentes.pedir({});
export const soltarLectores = () => { codigos.cerrar(); patentes.cerrar(); };

// Sin dígito verificador: se aceptan recién al leerlos dos veces iguales.
const DEBILES = /code_?39|codabar|itf|code_?93/i;
// UPC-A y EAN-13 son el mismo código: cada lector lo devuelve a su manera.
const unificar = r => r && { texto: /^0\d{12}$/.test(r.texto) ? r.texto.slice(1) : r.texto.trim(), debil: !!r.dudoso || DEBILES.test(r.formato), puntos: r.puntos };

let nativo;
async function lectorDelTelefono() {
  if (nativo !== undefined) return nativo;
  nativo = null;
  try {
    const f = (await window.BarcodeDetector.getSupportedFormats()).filter(x => ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'code_93', 'itf', 'codabar', 'qr_code', 'data_matrix'].includes(x));
    if (f.length) nativo = new window.BarcodeDetector({ formats: f });
  } catch { /* iPhone no tiene */ }
  return nativo;
}

// Cada vuelta mira distinto: el centro con todo el detalle, la pantalla entera, y el centro a fondo.
const MIRADAS = [[{ cuadrado: 0.9 }, false], [{ ancho: 1300 }, false], [{ cuadrado: 0.7, ancho: 900 }, true]];
// El lector a veces devuelve solo la línea que leyó: se le da cuerpo para que rodee el código.
function contorno(p) {
  if (p?.length !== 4) return undefined;
  const [a, b, c, d] = p, med = (m, n) => [(m[0] + n[0]) / 2, (m[1] + n[1]) / 2], i = med(a, d), f = med(b, c);
  const largo = Math.hypot(f[0] - i[0], f[1] - i[1]) || 1, u = [(f[0] - i[0]) / largo, (f[1] - i[1]) / largo], m = 8;
  const alto = Math.max(Math.hypot(d[0] - a[0], d[1] - a[1]), Math.hypot(c[0] - b[0], c[1] - b[1]), largo * 0.32) / 2 + m;
  return [[i, -1, -1], [f, 1, -1], [f, 1, 1], [i, -1, 1]].map(([q, s, l]) => [q[0] + u[0] * m * s - u[1] * alto * l, q[1] + u[1] * m * s + u[0] * alto * l]);
}
const ubicado = (r, toma) => r && { ...r, puntos: contorno(r.puntos?.map(toma.aPantalla)) };
export async function leerCodigo(video, vuelta) {
  const [zona, reforzar] = MIRADAS[vuelta % MIRADAS.length];
  const toma = capturar(video, zona);
  if (!toma) return null;
  const n = await lectorDelTelefono();
  if (n) {
    const vistos = await n.detect(toma.img).catch(() => []), r = vistos.find(x => !esPagina(x.rawValue)) || vistos[0];
    if (r?.rawValue) return ubicado(unificar({ texto: r.rawValue, formato: r.format, puntos: r.cornerPoints }), toma);
  }
  return ubicado(unificar(await enviar(codigos, toma.img, { reforzar })), toma);
}

export async function leerPatente(video, vuelta) {
  const toma = capturar(video, vuelta % 3 === 2 ? { ancho: 1100 } : { cuadrado: 1.1 });
  return toma ? (await enviar(patentes, toma.img)).map(r => ubicado(r, toma)) : [];
}

// Foto sacada con la cámara del teléfono: enfoca mejor que el video y sirve para lo difícil.
export async function leerFoto(archivo, { codigo = true, patente = true }) {
  const tomas = await deFoto(archivo, [1600, 2600, 900]);
  if (codigo) {
    for (const reforzar of [false, true]) {
      for (const t of tomas) {
        const r = unificar(await enviar(codigos, t(), { reforzar }));
        if (r) return { codigo: r.texto };
      }
    }
  }
  if (patente) {
    const [p] = await enviar(patentes, tomas[0]());
    if (p && p.seguro > 0.35) return { patente: p.patente, segura: p.peor > 0.45 };
  }
  return null;
}

function distancia(a, b) {
  if (a.length !== b.length) return 9;
  return [...a].reduce((n, c, i) => n + (c !== b[i]), 0);
}
// Autos que ya pasaron por el taller con una patente casi igual a la leída.
export const parecidas = (leida, conocidas) => conocidas.map(p => [p, distancia(normalizarPatente(leida), p)]).filter(x => x[1] <= 2).sort((a, b) => a[1] - b[1]).slice(0, 3).map(x => x[0]);
