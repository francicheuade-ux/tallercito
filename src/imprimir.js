import { plata, formatearPatente, aFecha } from './util';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Abre el presupuesto listo para imprimir o guardar como PDF (para mandar a la municipalidad).
export function imprimirPresupuesto(b, empresa = {}) {
  const fecha = (aFecha(b.date ? `${b.date}T12:00:00` : b.createdAt) || new Date()).toLocaleDateString('es-AR');
  const items = (b.partsUsed || []).map(it => `<tr><td>${esc(it.name)}</td><td class="n">${esc(it.qty)}</td><td class="n">${plata(it.cost)}</td><td class="n">${plata((Number(it.cost) || 0) * (Number(it.qty) || 0))}</td></tr>`).join('');
  const mo = Number(b.laborCost) > 0 ? `<tr class="mo"><td>Mano de obra</td><td></td><td></td><td class="n">${plata(b.laborCost)}</td></tr>` : '';
  const html = `<!DOCTYPE html><html lang="es-AR"><head><meta charset="utf-8"><title>Presupuesto ${esc(b.budgetNumber)}</title>
<link href="https://fonts.googleapis.com/css2?family=Rubik:wght@400;500;700&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Rubik,Arial,sans-serif;color:#232A31;max-width:800px;margin:0 auto;padding:36px;font-size:14px;line-height:1.45}
header{display:flex;justify-content:space-between;gap:24px;padding-bottom:18px;border-bottom:3px solid #232A31;margin-bottom:22px}
h1{font-size:24px}
.sub{color:#5B6670;font-size:12.5px;margin-top:4px}
.doc{text-align:right}
.doc strong{font-size:20px;display:block}
.datos{display:grid;grid-template-columns:1fr 1fr;gap:10px 24px;margin-bottom:22px}
.datos div span{display:block;color:#5B6670;font-size:12px}
.datos div b{font-size:15px}
table{width:100%;border-collapse:collapse}
th{text-align:left;font-size:12px;color:#5B6670;border-bottom:1.5px solid #232A31;padding:8px 6px}
td{padding:9px 6px;border-bottom:1px solid #D3D8DD}
.n{text-align:right;white-space:nowrap}
.mo td{color:#5B6670}
.total{display:flex;justify-content:space-between;font-size:20px;font-weight:700;margin-top:14px;padding-top:12px;border-top:3px solid #232A31}
.desc{margin-bottom:16px}
.pie{margin-top:40px;color:#5B6670;font-size:12px}
.firma{margin-top:56px;width:240px;border-top:1.5px solid #232A31;padding-top:6px;text-align:center;font-size:12px;color:#5B6670}
@media print{body{padding:0}@page{margin:16mm}}
</style></head><body>
<header>
  <div>${empresa.showLogo && empresa.logoUrl ? `<img src="${esc(empresa.logoUrl)}" alt="" style="max-height:60px;margin-bottom:6px"><br>` : ''}
    <h1>${esc(empresa.nombre || 'Taller')}</h1>
    <p class="sub">${[empresa.direccion, empresa.telefono, empresa.email].filter(Boolean).map(esc).join('<br>')}${empresa.cuit ? `<br>CUIT ${esc(empresa.cuit)}` : ''}</p>
  </div>
  <div class="doc"><strong>Presupuesto N.º ${esc(b.budgetNumber || 's/n')}</strong><span class="sub">${fecha}</span></div>
</header>
<div class="datos">
  <div><span>Cliente</span><b>${esc(b.clientName)}${b.dependencia ? `, ${esc(b.dependencia)}` : ''}</b></div>
  <div><span>Vehículo</span><b>${esc(b.vehicle)}${b.interno ? `, interno ${esc(b.interno)}` : ''}</b></div>
  <div><span>Dominio</span><b>${esc(formatearPatente(b.plate))}</b></div>
  ${b.km ? `<div><span>Kilómetros</span><b>${esc(Number(b.km).toLocaleString('es-AR'))}</b></div>` : ''}
</div>
${b.description ? `<p class="desc">${esc(b.description)}</p>` : ''}
<table><thead><tr><th>Detalle</th><th class="n">Cant.</th><th class="n">Precio</th><th class="n">Importe</th></tr></thead><tbody>${items}${mo}</tbody></table>
<div class="total"><span>Total</span><span>${plata(b.totalCost)}</span></div>
<p class="pie">Precios con IVA incluido.</p>
<div class="firma">Firma y sello</div>
<script>window.onload=()=>setTimeout(()=>window.print(),400)</script>
</body></html>`;
  const w = window.open('', '_blank');
  if (!w) return false;
  w.document.write(html);
  w.document.close();
  return true;
}
