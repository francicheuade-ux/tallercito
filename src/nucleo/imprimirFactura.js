// La factura con todo lo que pide ARCA: letra, CAE, vencimiento y QR.
import { abrirHoja, esc } from './imprimir';
import { prepararQR, qrDe } from './etiquetas';
import { CONDICIONES } from './arca';

const pesos = n => Number(n || 0).toLocaleString('es-AR', { style: 'currency', currency: 'ARS', minimumFractionDigits: 2 });
const dia = v => { const m = String(v || '').match(/^(\d{4})-?(\d\d)-?(\d\d)/); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; };

export function datosQR(f) {
  const j = { ver: 1, fecha: f.fecha, cuit: Number(f.emisor.cuit), ptoVta: f.puntoVenta, tipoCmp: f.arca.CbteTipo, nroCmp: f.nro, importe: f.monto, moneda: 'PES', ctz: 1, ...(f.arca.DocTipo === 99 ? {} : { tipoDocRec: f.arca.DocTipo, nroDocRec: Number(f.arca.DocNro) }), tipoCodAut: 'E', codAut: Number(f.cae) };
  return `https://www.arca.gob.ar/fe/qr/?p=${btoa(JSON.stringify(j))}`;
}
export const prepararFactura = f => prepararQR([datosQR(f)]);

const ESTILO = `*{box-sizing:border-box;margin:0;padding:0}body{font-family:Arial,Helvetica,sans-serif;font-size:12.5px;line-height:1.45;color:#000;max-width:800px;margin:0 auto;padding:28px}
.cab{display:grid;grid-template-columns:1fr 64px 1fr;border:1.5px solid #000}.cab>div{padding:14px}.letra{border:1.5px solid #000;border-top:0;text-align:center;align-self:start;padding:6px 0!important}.letra b{display:block;font-size:34px;line-height:1.1}.letra span{font-size:9px}
h1{font-size:19px;margin-bottom:6px}.caja{border:1.5px solid #000;border-top:0;padding:10px 14px;display:grid;grid-template-columns:1fr 1fr;gap:3px 20px}
table{width:100%;border-collapse:collapse;margin-top:14px}th{background:#eee;text-align:left}th,td{border:1px solid #000;padding:8px;vertical-align:top}.n{text-align:right;white-space:nowrap}.det{white-space:pre-wrap}
.tot{margin:14px 0 0 auto;width:320px}.tot div{display:flex;justify-content:space-between;padding:3px 0}.tot .t{font-size:17px;font-weight:700;border-top:1.5px solid #000;margin-top:4px;padding-top:7px}
.fis{border:1px solid #000;padding:9px 12px;margin-top:16px}.pie{display:flex;gap:18px;align-items:center;margin-top:24px}.pie svg{width:32mm;height:32mm;flex-shrink:0}.pie .cae{margin-left:auto;text-align:right;font-size:13.5px}
.falsa{border:2px solid #000;text-align:center;font-weight:700;font-size:16px;padding:8px;margin-bottom:12px}@media print{body{padding:0}@page{size:A4;margin:12mm}}`;

export function hojaFactura(f) {
  const { emisor: e, receptor: r } = f, a = f.arca.CbteTipo === 1, cond = CONDICIONES.find(c => c.id === f.arca.CondicionIVAReceptorId)?.titulo || '';
  const doc = f.arca.DocTipo === 80 ? `CUIT: ${f.arca.DocNro}` : f.arca.DocTipo === 96 ? `DNI: ${f.arca.DocNro}` : '';
  return `${f.prueba ? '<div class="falsa">PRUEBA. SIN VALIDEZ FISCAL</div>' : ''}<div class="cab"><div><h1>${esc(e.nombre)}</h1>${esc(e.direccion)}<br>IVA Responsable Inscripto</div><div class="letra"><b>${a ? 'A' : 'B'}</b><span>COD. ${a ? '01' : '06'}</span></div>
<div><h1>Factura</h1>Punto de venta: ${String(f.puntoVenta).padStart(5, '0')}&nbsp;&nbsp;Comp. N.º ${String(f.nro).padStart(8, '0')}<br>Fecha de emisión: ${dia(f.fecha)}<br>CUIT: ${esc(e.cuit)}<br>Ingresos Brutos: ${esc(e.iibb)}<br>Inicio de actividades: ${dia(e.inicio)}</div></div>
<div class="caja"><span>Período facturado: ${dia(f.arca.desde)} al ${dia(f.arca.hasta)}</span><span>Vencimiento del pago: ${dia(f.arca.vence)}</span></div>
<div class="caja"><span>Cliente: <b>${esc(r.nombre)}</b></span><span>${esc(doc)}</span><span>Condición frente al IVA: ${esc(cond)}</span><span>${r.domicilio ? `Domicilio: ${esc(r.domicilio)}` : ''}</span></div>
<table><thead><tr><th>Detalle</th><th class="n">Cant.</th>${a ? '<th class="n">IVA</th>' : ''}<th class="n">Importe</th></tr></thead><tbody><tr><td class="det">${esc(f.detalle)}</td><td class="n">1</td>${a ? '<td class="n">21%</td>' : ''}<td class="n">${pesos(a ? f.neto : f.monto)}</td></tr></tbody></table>
<div class="tot">${a ? `<div><span>Neto gravado</span><span>${pesos(f.neto)}</span></div><div><span>IVA 21%</span><span>${pesos(f.iva)}</span></div>` : ''}<div class="t"><span>Total</span><span>${pesos(f.monto)}</span></div></div>
${a ? '' : `<div class="fis"><b>Régimen de Transparencia Fiscal al Consumidor (Ley 27.743)</b><br>IVA contenido: ${pesos(f.iva)}<br>Otros impuestos nacionales indirectos: ${pesos(0)}</div>`}
<div class="pie">${f.prueba ? '' : qrDe(datosQR(f))}<b>${f.prueba ? '' : 'Comprobante autorizado'}</b><div class="cae"><b>CAE N.º ${esc(f.cae)}</b><br>Vencimiento del CAE: ${dia(f.caeVence)}</div></div>`;
}
export const imprimirFactura = f => abrirHoja(`${f.tipo} ${f.numero}`, ESTILO, hojaFactura(f));
