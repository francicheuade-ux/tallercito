// Un solo PDF para presentar: carátula, presupuesto, orden de compra, factura y fotos.
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { condiciones, presupuestoCfg } from './config';
import { formatearPatente, plata, totalDe } from './reglas';

const A4 = [595.28, 841.89], M = 48;
const TINTA = rgb(0.08, 0.09, 0.12), SUAVE = rgb(0.36, 0.39, 0.44), LINEA = rgb(0.82, 0.84, 0.87);

export async function armarCarpeta({ x, b, r, empresa, adjuntosOC = [], adjuntosFactura = [], fotos = [], informe = [] }) {
  const pdf = await PDFDocument.create();
  const normal = await pdf.embedFont(StandardFonts.Helvetica), fuerte = await pdf.embedFont(StandardFonts.HelveticaBold);
  const permitidos = new Set(normal.getCharacterSet());
  // La letra del PDF no tiene emojis ni símbolos raros: se cambian para que no corten el armado.
  const limpio = t => [...String(t ?? '').replace(/[\u202f\u2009\t]/g, ' ')].map(c => (c === '\n' || permitidos.has(c.codePointAt(0)) ? c : '?')).join('');
  const fallidos = [];
  let hoja, y;
  const nueva = () => { hoja = pdf.addPage(A4); y = A4[1] - M; };
  const lugar = alto => { if (y - alto < M) nueva(); };
  const partir = (t, letra, cuerpo, ancho) => limpio(t).split('\n').flatMap(parrafo => {
    const l = []; let a = '';
    parrafo.split(' ').forEach(palabra => {
      let p = palabra;
      const cabe = s => letra.widthOfTextAtSize(s, cuerpo) <= ancho;
      if (cabe(a ? `${a} ${p}` : p)) { a = a ? `${a} ${p}` : p; return; }
      if (a) l.push(a);
      while (!cabe(p)) { let n = p.length - 1; while (n > 1 && !cabe(p.slice(0, n))) n--; l.push(p.slice(0, n)); p = p.slice(n); }
      a = p;
    });
    return [...l, a];
  });
  const texto = (t, { cuerpo = 11, letra = normal, color = TINTA, ancho = A4[0] - 2 * M, izq = M, abajo = 5 } = {}) => {
    partir(t, letra, cuerpo, ancho).forEach(l => { lugar(cuerpo + 4); y -= cuerpo; hoja.drawText(l, { x: izq, y, size: cuerpo, font: letra, color }); y -= abajo; });
  };
  const derecha = (t, yy, cuerpo = 11, letra = normal, color = TINTA) => { const s = limpio(t); hoja.drawText(s, { x: A4[0] - M - letra.widthOfTextAtSize(s, cuerpo), y: yy, size: cuerpo, font: letra, color }); };
  const raya = (grosor = 0.7, color = LINEA) => { y -= 4; hoja.drawLine({ start: { x: M, y }, end: { x: A4[0] - M, y }, thickness: grosor, color }); y -= 8; };
  const dato = (n, v) => { if (!v) return; lugar(34); texto(n, { cuerpo: 9.5, color: SUAVE, abajo: 3 }); texto(v, { cuerpo: 12.5, letra: fuerte, abajo: 9 }); };
  const fecha = f => (f ? new Date(`${String(f).slice(0, 10)}T12:00:00`).toLocaleDateString('es-AR') : '');
  const encabezado = titulo => {
    nueva();
    texto(empresa?.nombre || 'Taller', { cuerpo: 18, letra: fuerte });
    texto([empresa?.cuit && `CUIT ${empresa.cuit}`, empresa?.direccion, empresa?.telefono, empresa?.email].filter(Boolean).join('  |  '), { cuerpo: 9.5, color: SUAVE });
    raya(1.6, TINTA); y -= 8;
    texto(titulo, { cuerpo: 15, letra: fuerte, abajo: 14 });
  };

  // Carátula
  encabezado('Documentación del trabajo');
  dato('Cliente', [x.clientName, x.dependencia].filter(Boolean).join(', '));
  dato('Vehículo', [x.vehicle, x.plate && `dominio ${formatearPatente(x.plate)}`, x.interno && `interno ${x.interno}`].filter(Boolean).join(', '));
  dato('Trabajo', x.description);
  const oc = b?.oc || r?.oc, f = r?.factura || b?.factura;
  if (b) dato('Presupuesto', `${b.budgetNumber ? `N.º ${b.budgetNumber}, ` : ''}${plata(totalDe(b))}`);
  if (oc) dato('Orden de compra', `N.º ${oc.numero}, del ${fecha(oc.fecha)}, ${plata(oc.monto)}`);
  if (f) dato('Factura', `${f.tipo} ${f.numero}, del ${fecha(f.fecha)}, ${plata(f.monto)}`);

  if (b) {
    encabezado(`Presupuesto ${b.budgetNumber ? `N.º ${b.budgetNumber}` : ''}`);
    if (b.description) { texto(b.description); y -= 10; }
    const detalle = b.showDetail !== false;
    const filas = [...(b.partsUsed || []).map(i => [i.name, i.qty, i.cost * i.qty]), ...(b.extras || []).map(e => [e.desc, e.qty || 1, e.price * (e.qty || 1)]), ...(Number(b.laborCost) ? [[presupuestoCfg().mano, '', b.laborCost]] : [])];
    filas.forEach(([n, q, t]) => {
      const l = partir(Number(q) > 1 ? `${n} (${q})` : n, normal, 11, 370);
      lugar(l.length * 16 + 14);
      const arriba = y - 11;
      l.forEach(s => { y -= 11; hoja.drawText(s, { x: M, y, size: 11, font: normal, color: TINTA }); y -= 5; });
      if (detalle) derecha(plata(t), arriba);
      raya();
    });
    lugar(40); y -= 20;
    hoja.drawText('Total', { x: M, y, size: 15, font: fuerte, color: TINTA });
    derecha(plata(totalDe(b)), y, 15, fuerte);
    y -= 20;
    condiciones(b).forEach(t => texto(t, { cuerpo: 10.5 }));
    if (presupuestoCfg().pie) texto(presupuestoCfg().pie, { cuerpo: 9.5, color: SUAVE });
  }

  const bytes = async d => new Uint8Array(await (await fetch(d)).arrayBuffer());
  const imagen = async (data, caja) => {
    const im = data.startsWith('data:image/png') ? await pdf.embedPng(await bytes(data)) : await pdf.embedJpg(await bytes(data));
    const k = Math.min(caja.w / im.width, caja.h / im.height, 1.5), w = im.width * k, h = im.height * k;
    return () => hoja.drawImage(im, { x: caja.x + (caja.w - w) / 2, y: caja.y + (caja.h - h) / 2, width: w, height: h });
  };
  const adjuntar = async (lista, nombre) => {
    for (const a of lista) {
      try {
        if (a.data.startsWith('data:application/pdf')) {
          const otro = await PDFDocument.load(await bytes(a.data));
          (await pdf.copyPages(otro, otro.getPageIndices())).forEach(p => pdf.addPage(p));
        } else {
          const dibujar = await imagen(a.data, { x: M / 2, y: M / 2, w: A4[0] - M, h: A4[1] - M });
          nueva(); dibujar();
        }
      } catch (e) { console.error(e); fallidos.push(nombre); }
    }
  };
  await adjuntar(adjuntosOC, 'la orden de compra');
  await adjuntar(adjuntosFactura, 'la factura');

  if (informe.length) {
    encabezado('Informe técnico');
    informe.forEach(([t, l]) => { lugar(50); texto(t, { cuerpo: 12, letra: fuerte, abajo: 7 }); l.forEach(s => texto(`• ${s}`)); y -= 12; });
  }

  // Dos fotos por hoja
  const alto = (A4[1] - 3 * M) / 2;
  let puestas = 0;
  for (const a of fotos) {
    try {
      const dibujar = await imagen(a.data, { x: M, y: puestas % 2 ? M : 2 * M + alto, w: A4[0] - 2 * M, h: alto });
      if (puestas % 2 === 0) nueva();
      dibujar(); puestas++;
    } catch (e) { console.error(e); fallidos.push('una foto'); }
  }
  pdf.setTitle(limpio(`Carpeta ${x.vehicle || ''} ${formatearPatente(x.plate)}`)); pdf.setLanguage('es-AR');
  return { archivo: await pdf.save(), hojas: pdf.getPageCount(), fallidos };
}
