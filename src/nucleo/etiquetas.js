// Etiquetas para pegar en los repuestos: un QR con el código propio, el nombre y el lugar.
// El código es corto a propósito: el QR sale con cuadraditos grandes y se lee de lejos.
import { prepareZXingModule, writeBarcode } from 'zxing-wasm/writer';
import wasmUrl from 'zxing-wasm/writer/zxing_writer.wasm?url';
import { abajoCfg } from './config';
import { plata } from './reglas';
import { abrirHoja, esc } from './imprimir';

// Medidas en milímetros. Las adhesivas siguen las planchas A4 más comunes.
export const FORMATOS = [
  { id: 'portatil', titulo: 'Impresora portátil', detalle: 'Rollo de 57 mm, la de Fun Print' },
  { id: 'comun', titulo: 'Hoja común, para recortar', detalle: '24 por hoja A4', col: 3, fil: 8, ancho: 63.3, alto: 34.6, x: 10, y: 10, gx: 0, qr: 25, letra: 10, cortar: true },
  { id: 'a21', titulo: 'Plancha adhesiva mediana', detalle: '21 por hoja A4, de 63,5 x 38,1 mm', col: 3, fil: 7, ancho: 63.5, alto: 38.1, x: 7.2, y: 15.1, gx: 2.5, qr: 27, letra: 10 },
  { id: 'a65', titulo: 'Plancha adhesiva chica', detalle: '65 por hoja A4, de 38,1 x 21,2 mm', col: 5, fil: 13, ancho: 38.1, alto: 21.2, x: 4.75, y: 10.7, gx: 2.5, qr: 16, letra: 6.5 },
  { id: 'rollo', titulo: 'Impresora de etiquetas', detalle: 'Rollo de 50 x 25 mm', ancho: 50, alto: 25, qr: 20, letra: 8 },
];

const hechos = new Map(), matrices = new Map();
// Los cuadraditos negros del QR, para dibujarlo punto por punto.
export const matrizDe = c => matrices.get(c);
export async function prepararQR(codigos) {
  prepareZXingModule({ overrides: { locateFile: (p, pre) => (p.endsWith('.wasm') ? wasmUrl : pre + p) } });
  for (const c of codigos) {
    if (hechos.has(c)) continue;
    const { error, symbol } = await writeBarcode(c, { format: 'QRCode', ecLevel: 'Q', withQuietZones: false });
    if (error || !symbol) throw new Error(error || 'No se pudo armar el QR');
    const { data, width: w, height: h } = symbol;
    const puntos = [];
    let d = '';
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[y * w + x] < 128) { d += `M${x} ${y}h1v1h-1z`; puntos.push([x, y]); }
    matrices.set(c, { w, puntos });
    hechos.set(c, `<svg viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges"><path d="${d}"/></svg>`);
  }
}

export const qrDe = c => hechos.get(c) || '';

const estilo = f => `*{box-sizing:border-box;margin:0;padding:0}
html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font-family:Arial,Helvetica,sans-serif;color:#000;background:#fff}
.et{width:${f.ancho}mm;height:${f.alto}mm;padding:${f.letra < 7 ? 1.8 : 2.5}mm;display:flex;align-items:center;gap:${f.letra < 7 ? 1.8 : 3}mm;overflow:hidden}
.et svg{width:${f.qr}mm;height:${f.qr}mm;flex-shrink:0}
.et div{min-width:0;flex:1;font-size:${f.letra}pt;line-height:1.15}
.et b{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.et.lugar b{font-size:1.55em;line-height:1.08}
.et span{display:block;margin-top:.8mm;font-size:.88em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pag{position:relative;width:210mm;height:296.5mm;overflow:hidden;break-after:page}
.pag .et{position:absolute}.pag:last-child,.sola:last-child{break-after:auto}
.sola{break-after:page}${f.cortar ? '.pag .et{outline:.2mm dashed #999}' : ''}
@page{size:${f.col ? 'A4' : `${f.ancho}mm ${f.alto}mm`};margin:0}`;

// El último renglón se elige en Ajustes.
export const abajoDe = p => ({ lugar: (p.location || '').trim(), precio: Number(p.salePrice) > 0 ? plata(p.salePrice) : '', nada: '' }[abajoCfg()] ?? '');

const una = (p, extra = '') => `<div class="et${p.esLugar ? ' lugar' : ''}"${extra}>${hechos.get(p.etiqueta) || ''}<div><b>${esc(p.name?.trim())}</b><span>${esc(p.etiqueta)}</span>${abajoDe(p) ? `<span>${esc(abajoDe(p))}</span>` : ''}</div></div>`;

export const verEtiqueta = (p, f) => `<!DOCTYPE html><meta charset="utf-8"><style>${estilo(f)}</style>${una(p)}`;

// lista: [{ p, n }]. usadas: lugares que ya se despegaron de la plancha.
export function imprimirEtiquetas(lista, f, usadas = 0) {
  const todas = lista.flatMap(({ p, n }) => Array(n).fill(p));
  if (!f.col) return abrirHoja('Etiquetas', estilo(f), todas.map(p => una(p).replace('class="et', 'class="sola et')).join(''));
  const porHoja = f.col * f.fil, lugares = [...Array(usadas).fill(null), ...todas], hojas = [];
  for (let i = 0; i < lugares.length; i += porHoja) hojas.push(lugares.slice(i, i + porHoja));
  return abrirHoja('Etiquetas', estilo(f), hojas.map(h => `<div class="pag">${h.map((p, i) => (p ? una(p, ` style="left:${(f.x + (i % f.col) * (f.ancho + f.gx)).toFixed(2)}mm;top:${(f.y + Math.floor(i / f.col) * f.alto).toFixed(2)}mm"`) : '')).join('')}</div>`).join(''));
}
