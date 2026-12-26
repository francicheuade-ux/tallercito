// Pasa a PDF la misma hoja que se imprime: la dibuja escondida, mide dónde quedó cada cosa y la copia.
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const K = 72 / 96, ANCHO = 794, ALTO = 1123, MARGEN = 36; // De puntos de pantalla a puntos de PDF; A4.
const color = c => { const m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/.exec(c || ''); return m && m[4] !== '0' ? rgb(m[1] / 255, m[2] / 255, m[3] / 255) : null; };

async function dibujada(estilo, cuerpo) {
  const f = document.createElement('iframe');
  f.setAttribute('aria-hidden', 'true');
  f.style.cssText = `position:fixed;left:-9999px;top:0;width:${ANCHO}px;height:${ALTO}px;border:0;visibility:hidden`;
  f.srcdoc = `<!DOCTYPE html><html lang="es-AR"><head><meta charset="utf-8"><meta name="viewport" content="width=${ANCHO}"><style>${estilo} html{-webkit-text-size-adjust:100%} body{font-family:Helvetica,Arial,sans-serif!important;max-width:none!important}</style></head><body>${cuerpo}</body></html>`;
  const cargo = new Promise(ok => { f.onload = ok; });
  document.body.append(f);
  await cargo;
  return f;
}

// Renglones de texto con su lugar. Lo que la hoja recorta (nombres largos en etiquetas) tampoco va.
function textos(doc, vista) {
  const l = [], w = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const n = w.currentNode, p = n.parentElement;
    if (!n.data.trim() || ['STYLE', 'SCRIPT'].includes(p.tagName)) continue;
    const e = vista.getComputedStyle(p), corta = [];
    for (let a = p; a && a !== doc.body; a = a.parentElement) if (vista.getComputedStyle(a).overflow !== 'visible') corta.push(a.getBoundingClientRect());
    let u = null;
    for (const m of n.data.matchAll(/\S+/g)) {
      // Una palabra larga se puede partir en varios renglones: se mira letra por letra solo en ese caso.
      const rango = (a, b) => { const r = doc.createRange(); r.setStart(n, a); r.setEnd(n, b); return [...r.getClientRects()].filter(c => c.width); };
      const entera = rango(m.index, m.index + m[0].length), trozos = entera.length <= 1 ? [[m[0], entera[0]]] : [...m[0]].map((c, i) => [c, rango(m.index + i, m.index + i + 1)[0]]);
      trozos.forEach(([t, c], i) => {
        if (!c || corta.some(k => c.bottom > k.bottom + 2 || c.right > k.right + 2)) return;
        if (u && Math.abs(u.y - c.top) < 2) { u.t += (i ? '' : ' ') + t; u.der = c.right; } else { u = { t, x: c.left, der: c.right, y: c.top, alto: c.height, cuerpo: parseFloat(e.fontSize), fuerte: Number(e.fontWeight) >= 600, color: color(e.color) }; l.push(u); }
      });
    }
  }
  doc.querySelectorAll('li').forEach(li => { const c = li.getBoundingClientRect(), e = vista.getComputedStyle(li), s = parseFloat(e.fontSize); l.push({ t: '•', x: c.left - 14, der: c.left - 8, y: c.top + 2, alto: s * 1.15, cuerpo: s, color: color(e.color) }); });
  return l;
}

function cajas(doc, vista) {
  const l = [];
  doc.body.querySelectorAll('*').forEach(n => {
    if (n.closest('svg') || n.tagName === 'STYLE') return;
    const e = vista.getComputedStyle(n), c = n.getBoundingClientRect();
    if (!c.width) return;
    const fondo = color(e.backgroundColor);
    if (fondo) l.push({ x: c.left, y: c.top, an: c.width, al: c.height, color: fondo });
    const b = Object.fromEntries(['Top', 'Right', 'Bottom', 'Left'].map(k => [k, e[`border${k}Style`] === 'none' ? 0 : parseFloat(e[`border${k}Width`])]));
    const raya = (k, x, y, an, al) => { if (b[k]) l.push({ x, y, an, al, color: color(e[`border${k}Color`]) }); };
    raya('Top', c.left, c.top, c.width, b.Top); raya('Bottom', c.left, c.bottom - b.Bottom, c.width, b.Bottom);
    raya('Left', c.left, c.top, b.Left, c.height); raya('Right', c.right - b.Right, c.top, b.Right, c.height);
    if (e.outlineStyle === 'dashed') l.push({ x: c.left, y: c.top, an: c.width, al: c.height, borde: true });
  });
  return l;
}

async function imagenes(doc, pdf) {
  const l = [];
  for (const im of doc.images) {
    const c = im.getBoundingClientRect();
    if (!im.complete || !im.naturalWidth) continue;
    try {
      const k = document.createElement('canvas'); k.width = im.naturalWidth; k.height = im.naturalHeight;
      k.getContext('2d').drawImage(im, 0, 0);
      l.push({ x: c.left, y: c.top, an: c.width, al: c.height, im: await pdf.embedPng(k.toDataURL('image/png')) });
    } catch (e) { console.error('El logo no se pudo copiar', e); }
  }
  doc.querySelectorAll('svg').forEach(s => { const c = s.getBoundingClientRect(); l.push({ x: c.left, y: c.top, an: c.width, al: c.height, d: s.querySelector('path')?.getAttribute('d') || '', escala: c.width / s.viewBox.baseVal.width }); });
  return l;
}

// Dónde empieza cada hoja, sin cortar un renglón ni una imagen por la mitad.
function hojasDe(doc, enteros) {
  const fijas = [...doc.querySelectorAll('.pag,.sola')];
  if (fijas.length) return fijas.map(n => { const c = n.getBoundingClientRect(); return { desde: c.top, hasta: c.bottom, arriba: 0, an: c.width, al: c.height }; });
  const fin = Math.max(...enteros.map(t => t.y + t.alto), 0), l = [];
  let desde = 0;
  for (;;) {
    const arriba = l.length ? MARGEN : 0, tope = desde + ALTO - MARGEN - arriba;
    let hasta = tope;
    if (fin > tope) for (let v = 0; v < 50; v++) { const c = enteros.find(t => t.y < hasta && t.y + t.alto > hasta && t.y > desde); if (!c) break; hasta = c.y - 1; }
    l.push({ desde, hasta, arriba, an: ANCHO, al: ALTO });
    if (fin <= tope) return l;
    desde = hasta;
  }
}

export async function pdfDeHoja(titulo, estilo, cuerpo) {
  const f = await dibujada(estilo, cuerpo);
  try {
    const doc = f.contentDocument, vista = f.contentWindow, pdf = await PDFDocument.create();
    const normal = await pdf.embedFont(StandardFonts.Helvetica), fuerte = await pdf.embedFont(StandardFonts.HelveticaBold), sabe = new Set(normal.getCharacterSet());
    const limpio = t => [...t.replace(/[\u00a0\u202f\u2009]/g, ' ').replace(/−/g, '-')].map(c => (sabe.has(c.codePointAt(0)) ? c : '?')).join('');
    await Promise.race([Promise.all([...doc.images].map(i => i.decode().catch(() => {}))), new Promise(ok => { setTimeout(ok, 4000); })]);
    const T = textos(doc, vista), C = cajas(doc, vista), I = await imagenes(doc, pdf);
    for (const h of hojasDe(doc, [...T, ...I.map(i => ({ ...i, alto: i.al }))])) {
      const p = pdf.addPage([h.an * K, h.al * K]), Y = y => (h.al - (y - h.desde + h.arriba)) * K, aca = y => y >= h.desde - 0.5 && y < h.hasta - 0.5;
      C.filter(c => aca(c.y)).forEach(c => p.drawRectangle({ x: c.x * K, y: Y(c.y + c.al), width: c.an * K, height: c.al * K, ...(c.borde ? { borderColor: rgb(0.6, 0.6, 0.6), borderWidth: 0.5, borderDashArray: [3, 3] } : { color: c.color || rgb(0, 0, 0) }) }));
      I.filter(i => aca(i.y)).forEach(i => (i.im ? p.drawImage(i.im, { x: i.x * K, y: Y(i.y + i.al), width: i.an * K, height: i.al * K }) : p.drawSvgPath(i.d, { x: i.x * K, y: Y(i.y), scale: i.escala * K, color: rgb(0, 0, 0) })));
      T.filter(t => aca(t.y)).forEach(t => {
        const s = limpio(t.t), letra = t.fuerte ? fuerte : normal, ancho = letra.widthOfTextAtSize(s, t.cuerpo);
        // Si la letra del PDF es apenas más ancha que la de la pantalla, se achica para que entre igual.
        p.drawText(s, { x: t.x * K, y: Y(t.y + t.alto * 0.79), size: t.cuerpo * K * Math.min(1, (t.der - t.x + 0.5) / ancho), font: letra, color: t.color || rgb(0, 0, 0) });
      });
    }
    pdf.setTitle(limpio(titulo)); pdf.setLanguage('es-AR');
    return new Uint8Array(await pdf.save());
  } finally { f.remove(); }
}
