// El camino de cada trabajo de un organismo, desde que se manda el presupuesto hasta que se cobra,
// y cuándo conviene reclamar. Los plazos son días sin novedades.
import { aFecha, diasDesde, esOrganismo, etapaDe, formatearPatente, ordenDeOrganismo, plata, saldoDe, totalACobrar, totalDe } from './reglas';

export const PASOS = {
  esperando: { titulo: 'Esperando orden', tipo: 'enviado', plazo: 15 },
  empezar: { titulo: 'Para empezar', tipo: 'oc', plazo: 3 },
  taller: { titulo: 'En el taller', tipo: 'trabajo', plazo: Infinity },
  facturar: { titulo: 'Para facturar', tipo: 'ambar', plazo: 1 },
  cobrar: { titulo: 'Sin cobrar', tipo: 'rojo', plazo: 30 },
  cobrada: { titulo: 'Cobrada', tipo: 'cobrado', plazo: Infinity },
};
const SILENCIO = 7; // Después de reclamar, no vuelve a avisar por una semana.

const pasoDe = r => (r.paymentStatus === 'pagado' ? 'cobrada' : r.factura ? 'cobrar' : ['listo', 'entregado'].includes(r.status) ? 'facturar' : 'taller');
const desdeDe = (paso, b, r) => ({
  esperando: b?.createdAt || b?.date, empezar: b?.oc?.fecha, taller: r?.date,
  facturar: r?.listoEn || r?.entregadoEn || r?.date, cobrar: r?.factura?.fecha, cobrada: r?.payments?.at(-1)?.date,
}[paso]);

function fila(b, r) {
  const x = r || b, oc = b?.oc || r?.oc;
  const paso = r ? pasoDe(r) : b.oc ? 'empezar' : 'esperando';
  const desde = desdeDe(paso, b, r), dias = diasDesde(desde);
  const reclamo = [...(b?.reclamos || []), ...(r?.reclamos || [])].filter(c => c.paso === paso).map(c => c.fecha).sort().at(-1);
  return {
    id: x.id, b, r, x, oc, paso, desde, dias, reclamo,
    monto: r ? (paso === 'cobrada' ? totalACobrar(r) : saldoDe(r)) : oc?.monto || totalDe(b),
    // Un trabajo en el taller se abre en su orden; antes de eso, en el presupuesto.
    ruta: r ? ['orden', r.id] : ['presupuesto', b.id],
    avisar: dias >= PASOS[paso].plazo && (!reclamo || diasDesde(reclamo) >= SILENCIO),
  };
}

export function trabajosOrganismo({ budgets, repairs, clients }) {
  const cliente = new Map(clients.map(c => [c.id, c])), orden = new Map(repairs.map(r => [r.id, r])), usadas = new Set();
  const l = [];
  budgets.forEach(b => {
    const r = orden.get(b.repairId);
    if (r) usadas.add(r.id);
    if (!b.oc && !esOrganismo(cliente.get(b.clientId) || { name: b.clientName })) return;
    // Un presupuesto que siguió sin orden de trabajo enlazada ya no está esperando nada.
    if (!r && !['enviado', 'oc'].includes(etapaDe(b))) return;
    l.push(fila(b, r));
  });
  repairs.forEach(r => { if (!usadas.has(r.id) && ordenDeOrganismo(r, clients)) l.push(fila(null, r)); });
  return l.sort((a, b) => aFecha(b.desde) - aFecha(a.desde));
}

const URGENCIA = ['cobrar', 'facturar', 'esperando', 'empezar'];
export const paraReclamar = lista => lista.filter(o => o.avisar).sort((a, b) => URGENCIA.indexOf(a.paso) - URGENCIA.indexOf(b.paso) || b.dias - a.dias);

const hace = d => (d === 0 ? 'desde hoy' : d === 1 ? 'hace 1 día' : `hace ${d} días`);
export const textoAviso = o => ({
  esperando: `Presupuesto sin respuesta ${hace(o.dias)}`,
  empezar: `Orden de compra ${o.oc?.numero || ''} aprobada ${hace(o.dias)}, sin empezar`,
  taller: `En el taller ${hace(o.dias)}`,
  facturar: o.r?.listoEn || o.r?.entregadoEn ? `Terminado ${hace(o.dias)}, falta facturar` : 'Terminado, falta facturar',
  cobrar: `${o.r?.factura?.tipo || 'Factura'} ${o.r?.factura?.numero || ''} sin cobrar ${hace(o.dias)}`,
  cobrada: 'Cobrada',
}[o.paso]);

export const mensajeReclamo = o => {
  const auto = `${o.x.vehicle || 'vehículo'}${o.x.plate ? ` (${formatearPatente(o.x.plate)})` : ''}${o.x.interno ? `, interno ${o.x.interno}` : ''}`;
  if (o.paso === 'esperando') return `Hola, ¿cómo va? Les consulto por el presupuesto ${Number(o.b.budgetNumber) || ''} del ${auto} por ${plata(o.monto)}. ¿Tienen novedades de la orden de compra? Gracias.`;
  return `Hola, ¿cómo va? Les consulto por el pago de la ${o.r.factura.tipo} ${o.r.factura.numero} del ${auto}${o.oc?.numero ? `, orden de compra ${o.oc.numero}` : ''}, por ${plata(o.monto)}. ¿Tienen fecha estimada? Gracias.`;
};
export const sePuedeReclamar = o => ['esperando', 'cobrar'].includes(o.paso);

// Cuánto hay en cada dependencia y cuánto tarda en pagar desde la factura.
export function porDependencia(lista) {
  const m = new Map();
  lista.forEach(o => {
    const cliente = o.x.clientName || 'Sin cliente', area = o.x.dependencia || o.b?.dependencia || '';
    const k = `${cliente}|${area.trim().toLowerCase()}`;
    if (!m.has(k)) m.set(k, { id: k, cliente, area: area.trim() || 'Sin dependencia', trabajos: 0, esperando: 0, aprobado: 0, facturar: 0, cobrar: 0, demoras: [] });
    const f = m.get(k);
    f.trabajos++;
    if (o.paso === 'esperando') f.esperando += o.monto;
    else if (['empezar', 'taller'].includes(o.paso)) f.aprobado += o.monto;
    else if (o.paso === 'facturar') f.facturar += o.monto;
    else if (o.paso === 'cobrar') f.cobrar += o.monto;
    const pago = aFecha(o.r?.payments?.at(-1)?.date), factura = aFecha(o.r?.factura?.fecha);
    if (o.paso === 'cobrada' && pago && factura) f.demoras.push(Math.max(0, Math.round((pago - factura) / 864e5)));
  });
  return [...m.values()].map(f => ({ ...f, demora: f.demoras.length ? Math.round(f.demoras.reduce((a, b) => a + b, 0) / f.demoras.length) : null })).sort((a, b) => b.cobrar - a.cobrar || b.facturar - a.facturar);
}
