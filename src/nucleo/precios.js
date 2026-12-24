// Actualizar precios: por porcentaje o con la lista del proveedor (Excel, CSV o pegada).
import { num } from './reglas';

export const redondear = (n, a) => (n > 0 && a > 1 ? Math.max(a, Math.round(n / a) * a) : Math.round(n));

// ── Cambios por porcentaje ──
export function subir(productos, { pct, que, a }) {
  const k = 1 + pct / 100;
  return productos.map(p => {
    const c = { p };
    if (que !== 'venta' && Number(p.cost) > 0) c.cost = redondear(p.cost * k, a);
    if (que !== 'costo' && Number(p.salePrice) > 0) c.salePrice = redondear(p.salePrice * k, a);
    return c;
  }).filter(cambia);
}
export const fijarGanancia = (productos, { pct, a }) => productos.filter(p => Number(p.cost) > 0).map(p => ({ p, salePrice: redondear(p.cost * (1 + pct / 100), a) })).filter(cambia);
export const cambia = c => (c.cost !== undefined && c.cost !== Number(c.p.cost)) || (c.salePrice !== undefined && c.salePrice !== Number(c.p.salePrice)) || !!c.codigoLista;

// ── Lectura de la lista ──
// "1,234.50" y "1.234,50" son lo mismo según quién la escribió.
export const precioTexto = t => {
  if (typeof t === 'number') return t;
  const s = String(t ?? '').replace(/[^\d.,-]/g, '');
  return s.includes(',') && s.lastIndexOf('.') > s.lastIndexOf(',') ? Number(s.replace(/,/g, '')) || 0 : num(s);
};

export function leerTexto(t) {
  const cab = t.split(/\r?\n/).slice(0, 15).join('\n'), cuenta = s => cab.split(s).length;
  const sep = ['\t', ';', ','].sort((a, b) => cuenta(b) - cuenta(a))[0];
  const filas = [];
  let fila = [], celda = '', dentro = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (dentro) { if (c === '"' && t[i + 1] === '"') { celda += '"'; i++; } else if (c === '"') dentro = false; else celda += c; }
    else if (c === '"' && !celda) dentro = true;
    else if (c === sep) { fila.push(celda.trim()); celda = ''; }
    else if (c === '\n') { fila.push(celda.trim()); filas.push(fila); fila = []; celda = ''; }
    else if (c !== '\r') celda += c;
  }
  if (celda || fila.length) { fila.push(celda.trim()); filas.push(fila); }
  return filas.filter(f => f.some(Boolean));
}

const inflar = async b => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
// Un .xlsx es un zip con XML adentro.
async function abrirZip(u8) {
  const d = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  let f = u8.length - 22;
  while (f >= 0 && d.getUint32(f, true) !== 0x06054b50) f--;
  if (f < 0) throw new Error('El archivo está dañado.');
  const n = d.getUint16(f + 10, true), partes = new Map();
  let p = d.getUint32(f + 16, true);
  for (let i = 0; i < n; i++) {
    const nombre = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + d.getUint16(p + 28, true)));
    partes.set(nombre, { metodo: d.getUint16(p + 10, true), largo: d.getUint32(p + 20, true), en: d.getUint32(p + 42, true) });
    p += 46 + d.getUint16(p + 28, true) + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
  }
  return { nombres: [...partes.keys()], leer: async k => {
    const x = partes.get(k);
    if (!x) return '';
    const ini = x.en + 30 + d.getUint16(x.en + 26, true) + d.getUint16(x.en + 28, true), crudo = u8.subarray(ini, ini + x.largo);
    return new TextDecoder().decode(x.metodo ? await inflar(crudo) : crudo);
  } };
}
const sinXml = t => t.replace(/&#(x?)([0-9a-f]+);/gi, (_, h, c) => String.fromCodePoint(parseInt(c, h ? 16 : 10))).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const textos = x => [...x.replace(/<rPh[\s\S]*?<\/rPh>/g, '').matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g)].map(m => sinXml(m[1])).join('');
const columna = r => [...r.replace(/\d/g, '')].reduce((s, c) => s * 26 + c.charCodeAt(0) - 64, 0) - 1;

export async function leerExcel(u8) {
  const zip = await abrirZip(u8);
  const comunes = [...(await zip.leer('xl/sharedStrings.xml')).matchAll(/<(?:\w+:)?si>([\s\S]*?)<\/(?:\w+:)?si>/g)].map(m => textos(m[1]));
  let mejor = [];
  // La hoja con más renglones es la lista; las otras suelen ser carátulas.
  for (const h of zip.nombres.filter(k => /^xl\/worksheets\/[^/]+\.xml$/.test(k))) {
    const xml = await zip.leer(h), filas = [];
    for (const [, f] of xml.matchAll(/<(?:\w+:)?row\b[^>]*>([\s\S]*?)<\/(?:\w+:)?row>/g)) {
      const fila = [];
      let i = -1;
      for (const [, at, cu = ''] of f.matchAll(/<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
        const r = at.match(/\br="([A-Z]+\d+)"/)?.[1], tipo = at.match(/\bt="(\w+)"/)?.[1];
        i = r ? columna(r) : i + 1;
        const v = cu.match(/<(?:\w+:)?v>([\s\S]*?)<\/(?:\w+:)?v>/)?.[1];
        fila[i] = tipo === 's' ? comunes[Number(v)] ?? '' : tipo === 'inlineStr' ? textos(cu) : v === undefined || tipo === 'e' ? '' : tipo === 'str' ? sinXml(v) : Number(v);
      }
      const llena = Array.from(fila, x => (typeof x === 'string' ? x.trim() : x ?? ''));
      if (llena.some(x => x !== '')) filas.push(llena);
    }
    if (filas.length > mejor.length) mejor = filas;
  }
  return mejor;
}

export async function leerArchivo(archivo) {
  const u8 = new Uint8Array(await archivo.arrayBuffer());
  if (u8[0] === 0x50 && u8[1] === 0x4b) return leerExcel(u8);
  if (u8[0] === 0xd0 && u8[1] === 0xcf) throw new Error('Es un Excel viejo (.xls). Abrilo y guardalo como .xlsx, o copiá las celdas y pegalas acá.');
  if (u8[0] === 0x25 && u8[1] === 0x50) throw new Error('Es un PDF. Pedile al proveedor la lista en Excel.');
  let t;
  try { t = new TextDecoder('utf-8', { fatal: true }).decode(u8); } catch { t = new TextDecoder('windows-1252').decode(u8); }
  return leerTexto(t);
}

// ── Qué columna es cada cosa ──
const llano = t => String(t ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const TITULOS = { precio: /prec|lista|importe|neto|costo|p\.? ?unit|\$|contado/, codigo: /cod|\bart\b|ref|sku|barra|ean|\bid\b/, nombre: /desc|detalle|producto|nombre|articulo|denominacion/ };
export function columnas(filas) {
  const ancho = Math.max(0, ...filas.slice(0, 200).map(f => f.length));
  const iT = filas.slice(0, 30).findIndex(f => Object.values(TITULOS).filter(r => f.some(c => typeof c === 'string' && c.length < 40 && r.test(llano(c)))).length >= 2 && !f.some(c => typeof c === 'number'));
  const cuerpo = filas.slice(iT + 1).slice(0, 300), titulos = iT >= 0 ? filas[iT] : [];
  const col = Array.from({ length: ancho }, (_, i) => {
    const v = cuerpo.map(f => f[i]).filter(x => x !== undefined && x !== '');
    return { i, n: v.length, precio: v.filter(x => typeof x === 'number' ? x > 0 : /^\s*\$?\s*[\d.,]+\s*$/.test(x) && precioTexto(x) > 0).length / (v.length || 1), largo: v.reduce((s, x) => s + String(x).length, 0) / (v.length || 1), distintos: new Set(v).size / (v.length || 1), t: llano(titulos[i]) };
  }).filter(c => c.n > cuerpo.length * 0.3);
  const usar = (k, libres, orden) => libres.filter(c => TITULOS[k].test(c.t)).sort(orden)[0];
  const precio = usar('precio', col.filter(c => c.precio > 0.6), (a, b) => a.i - b.i) || col.filter(c => c.precio > 0.8).at(-1);
  const resto = col.filter(c => c !== precio);
  const nombre = resto.filter(c => TITULOS.nombre.test(c.t) && c.precio < 0.5).sort((a, b) => b.largo - a.largo)[0] || resto.filter(c => c.precio < 0.5).sort((a, b) => b.largo - a.largo)[0];
  const codigo = usar('codigo', resto.filter(c => c !== nombre), (a, b) => a.i - b.i) || resto.filter(c => c !== nombre && c.distintos > 0.9).sort((a, b) => a.i - b.i)[0];
  return { desde: iT + 1, ancho, titulos: Array.from({ length: ancho }, (_, i) => String(titulos[i] || '') || `Columna ${i + 1}`), precio: precio?.i ?? -1, nombre: nombre?.i ?? -1, codigo: codigo?.i ?? -1 };
}
export const renglonesDe = (filas, c) => filas.slice(c.desde).map(f => ({ codigo: c.codigo >= 0 ? String(f[c.codigo] ?? '') : '', nombre: c.nombre >= 0 ? String(f[c.nombre] ?? '') : '', precio: precioTexto(f[c.precio]) })).filter(r => r.precio > 0 && (r.codigo || r.nombre));

// ── Encontrar los repuestos propios en la lista ──
const clave = c => String(c ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^0+(?=.)/, '');
const palabras = t => [...new Set(llano(t).split(/[^a-z0-9]+/).filter(x => x.length > 1 && !['de', 'para', 'del', 'con', 'la', 'el'].includes(x)))];
export function emparejar(productos, renglones) {
  const porCodigo = new Map(), porNombre = new Map(), repetido = new Set();
  renglones.forEach(r => {
    const k = clave(r.codigo), n = palabras(r.nombre).join(' ');
    if (k.length > 2) { if (porCodigo.has(k) && porCodigo.get(k).precio !== r.precio) repetido.add(k); porCodigo.set(k, r); }
    if (n) porNombre.set(n, porNombre.has(n) ? null : r);
  });
  const conPalabras = renglones.map(r => [r, new Set(palabras(r.nombre))]);
  return productos.map(p => {
    const k = [p.codigoLista, p.barcode, p.sku].map(clave).find(x => x.length > 2 && porCodigo.has(x) && !repetido.has(x));
    const r = (k && porCodigo.get(k)) || porNombre.get(palabras(p.name).join(' '));
    if (r) return { p, r };
    const w = palabras(p.name);
    const parecidos = w.length ? conPalabras.map(([x, s]) => [x, w.filter(y => s.has(y)).length / w.length]).filter(([, n]) => n >= 0.5).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([x]) => x) : [];
    return { p, parecidos };
  });
}

// Mantiene la ganancia que ya tenía cada repuesto; al que no tiene precio de venta le pone la elegida.
export function conLista({ p, r }, { iva, descuento, ganancia, a }) {
  const cost = Math.round(r.precio * (1 - (descuento || 0) / 100) * (iva ? 1.21 : 1));
  const viejo = Number(p.cost), venta = Number(p.salePrice), c = { p, cost };
  if (viejo > 0 && venta > 0) c.salePrice = redondear(cost * venta / viejo, a);
  else if (!venta && ganancia > 0) c.salePrice = redondear(cost * (1 + ganancia / 100), a);
  if (r.codigo && clave(r.codigo).length > 2 && ![p.codigoLista, p.barcode, p.sku].some(x => clave(x) === clave(r.codigo))) c.codigoLista = r.codigo;
  return c;
}
