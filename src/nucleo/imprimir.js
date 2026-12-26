import { avisar } from '../ui/avisos';
import { enInicio, entregar, nombreArchivo } from './archivo';
import { condiciones, presupuestoCfg } from './config';
import { partesInforme } from './informe';
import { plata, formatearPatente, aFecha, totalDe, numeroOrden } from './reglas';

export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const ESTILO = `*{box-sizing:border-box;margin:0;padding:0}
body{font-family:system-ui,Arial,sans-serif;color:#15181E;max-width:800px;margin:0 auto;padding:36px;font-size:14px;line-height:1.45}
header{display:flex;justify-content:space-between;gap:24px;padding-bottom:18px;border-bottom:3px solid #15181E;margin-bottom:22px}
h1{font-size:24px}
.sub{color:#5C6470;font-size:12.5px;margin-top:4px}
.doc{text-align:right}
.doc strong{font-size:20px;display:block}
.datos{display:grid;grid-template-columns:1fr 1fr;gap:10px 24px;margin-bottom:22px}
.datos div span{display:block;color:#5C6470;font-size:12px}
.datos div b{font-size:15px}
table{width:100%;border-collapse:collapse}
th{text-align:left;font-size:12px;color:#5C6470;border-bottom:1.5px solid #15181E;padding:8px 6px}
td{padding:9px 6px;border-bottom:1px solid #D3D8DD}
.n{text-align:right;white-space:nowrap}
.mo td{color:#5C6470}
.total{display:flex;justify-content:space-between;font-size:20px;font-weight:700;margin-top:14px;padding-top:12px;border-top:3px solid #15181E}
.desc{margin-bottom:16px;white-space:pre-wrap}
.pie{margin-top:40px;color:#5C6470;font-size:12px}
.firma{margin-top:56px;width:240px;border-top:1.5px solid #15181E;padding-top:6px;text-align:center;font-size:12px;color:#5C6470}
@media print{body{padding:0}@page{margin:16mm}}
`;

const encabezado = (empresa, titulo, fecha) => `<header>
  <div>${empresa.showLogo && empresa.logoUrl ? `<img src="${esc(empresa.logoUrl)}" alt="" style="max-height:60px;margin-bottom:6px"><br>` : ''}
    <h1>${esc(empresa.nombre || 'Taller')}</h1>
    <p class="sub">${[empresa.direccion, empresa.telefono, empresa.email, empresa.cuit && `CUIT ${empresa.cuit}`].filter(Boolean).map(esc).join('<br>')}</p>
  </div>
  <div class="doc"><strong>${esc(titulo)}</strong><span class="sub">${(aFecha(fecha) || new Date()).toLocaleDateString('es-AR')}</span></div>
</header>`;

const datosAuto = x => `<div class="datos">
  <div><span>Cliente</span><b>${esc(x.clientName)}${x.dependencia ? `, ${esc(x.dependencia)}` : ''}</b></div>
  <div><span>Vehículo</span><b>${esc(x.vehicle)}${x.interno ? `, interno ${esc(x.interno)}` : ''}</b></div>
  ${x.plate ? `<div><span>Dominio</span><b>${esc(formatearPatente(x.plate))}</b></div>` : ''}
  ${x.km ? `<div><span>Kilómetros</span><b>${esc(x.km)}</b></div>` : ''}
</div>`;

const tabla = (x, conPrecio, cfg = presupuestoCfg()) => {
  const items = [...(x.partsUsed || []), ...(x.extras || []).map(e => ({ name: e.desc, qty: Number(e.qty) || 1, cost: Number(e.price) || 0 }))];
  const mano = Number(x.laborCost) || 0;
  if (!items.length && !mano) return '';
  const fila = (n, q, p, t) => `<tr><td>${esc(n)}</td><td class="n">${esc(q)}</td>${conPrecio ? `<td class="n">${p}</td><td class="n">${t}</td>` : ''}</tr>`;
  return `<table><thead><tr><th>Detalle</th><th class="n">Cant.</th>${conPrecio ? '<th class="n">Precio</th><th class="n">Importe</th>' : ''}</tr></thead><tbody>
${items.map(it => fila(it.name, it.qty, ...(Number(it.cost) ? [plata(it.cost), plata(it.cost * (Number(it.qty) || 0))] : ['', '']))).join('')}${mano ? fila(cfg.mano, '', '', plata(mano)) : ''}</tbody></table>`;
};

const abrir = (titulo, cuerpo) => abrirHoja(titulo, ESTILO, cuerpo);
async function comoArchivo(titulo, estilo, cuerpo) {
  try {
    const { pdfDeHoja } = await import('./hojaPdf');
    await entregar(new File([await pdfDeHoja(titulo, estilo, cuerpo)], `${nombreArchivo(titulo)}.pdf`, { type: 'application/pdf' }));
  } catch (e) { console.error(e); avisar('No se pudo armar el PDF. Probá de nuevo.', 'error'); }
}
export function abrirHoja(titulo, estilo, cuerpo) {
  if (enInicio()) { comoArchivo(titulo, estilo, cuerpo); return true; }
  const w = window.open('', '_blank');
  if (!w) return false;
  w.document.write(`<!DOCTYPE html><html lang="es-AR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(titulo)}</title><style>${estilo}</style></head><body>${cuerpo}<script>window.onload=()=>setTimeout(()=>window.print(),300)</script></body></html>`);
  w.document.close();
  return true;
}

const tituloPresupuesto = b => (b.budgetNumber ? `Presupuesto N.º ${b.budgetNumber}` : 'Presupuesto');
const cuerpoPresupuesto = (b, empresa, c) => `<style>header,.total,th{border-color:${c.color}}.doc strong,h1{color:${c.color}}</style>${encabezado(empresa, tituloPresupuesto(b), b.date || b.createdAt)}${datosAuto(b)}
${b.description ? `<p class="desc">${esc(b.description)}</p>` : ''}${tabla(b, b.showDetail !== false, c)}
<div class="total"><span>Total</span><span>${plata(totalDe(b))}</span></div>
${condiciones(b, c).map((x, i) => `<p class="desc" style="margin:${i ? 6 : 24}px 0 0">${esc(x)}</p>`).join('')}
${c.pie ? `<p class="pie">${esc(c.pie)}</p>` : ''}${c.firma ? `<div class="firma">${esc(c.firma)}</div>` : ''}`;

// Presupuesto listo para imprimir o guardar como PDF.
export const imprimirPresupuesto = (b, empresa = {}) => abrir(tituloPresupuesto(b), cuerpoPresupuesto(b, empresa, presupuestoCfg()));
// La misma hoja, para verla mientras se edita.
export const verPresupuesto = (b, empresa = {}, c = presupuestoCfg()) => `<!DOCTYPE html><html lang="es-AR"><head><meta charset="utf-8"><style>${ESTILO}</style></head><body>${cuerpoPresupuesto(b, empresa, c)}</body></html>`;

// Orden de trabajo para el cliente o para dejar arriba del auto.
export const imprimirOrden = (r, taller = {}) => {
  const titulo = `Orden de trabajo ${numeroOrden(r)}`;
  const total = totalDe(r), x = r.recepcion;
  return abrir(titulo, `${encabezado(taller.empresas?.[0] || { nombre: taller.nombre }, titulo, r.date)}${datosAuto(r)}
${r.description ? `<p class="desc"><b>Trabajo a realizar</b><br>${esc(r.description)}</p>` : ''}${x ? `<p class="desc"><b>Cómo entró</b><br>${[x.nafta && `Nafta: ${x.nafta}`, x.objetos?.length && `Trae: ${x.objetos.join(', ')}`, x.golpes && `Golpes y observaciones: ${x.golpes}`].filter(Boolean).map(esc).join('<br>')}</p>` : ''}${tabla(r, true)}
${total ? `<div class="total"><span>Total</span><span>${plata(total)}</span></div>` : ''}${/^data:image\/png;base64,[\w+/=]+$/.test(r.firma?.img || '') ? `<img src="${r.firma.img}" alt="" style="display:block;width:240px;margin-top:28px"><div class="firma" style="margin-top:0">` : '<div class="firma">'}Firma del cliente</div>`);
};

export const imprimirInforme = (r, taller = {}) => abrir(`Diagnóstico ${numeroOrden(r)}`, `${encabezado(taller.empresas?.[0] || { nombre: taller.nombre }, 'Diagnóstico', new Date())}${datosAuto(r)}
${partesInforme(r).map(([t, l]) => `<p class="desc"><b>${esc(t)}</b></p><ul style="margin:-10px 0 20px 20px">${l.map(x => `<li style="margin-bottom:5px">${esc(x)}</li>`).join('')}</ul>`).join('')}`);
