// El recorrido del auto por el taller: turno, recepción, control, tareas, horas y próximo service.
import { aFecha, diaISO, esOrganismo, mesDe, normalizarPatente, num, saldoDe, totalACobrar, manoDe, totalExtras, plata, formatearPatente } from './reglas';
import { mensaje } from './config';

// A un organismo no se lo saluda por el nombre.
export const nombreDe = x => (esOrganismo({ name: x.clientName }) ? '' : (x.clientName || '').trim().split(/\s+/)[0]);

export const NAFTA = ['Reserva', '1/4', '1/2', '3/4', 'Lleno'];
export const RESULTADOS = [{ id: 'bien', titulo: 'Bien' }, { id: 'atencion', titulo: 'Pronto' }, { id: 'urgente', titulo: 'Urgente' }];

export const sumarDias = (iso, n) => { const d = aFecha(iso); d.setDate(d.getDate() + n); return diaISO(d); };
export const sumarMeses = (iso, n) => {
  const d = aFecha(iso), dia = d.getDate();
  d.setDate(1); d.setMonth(d.getMonth() + n);
  d.setDate(Math.min(dia, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return diaISO(d);
};
export const lunesDe = iso => sumarDias(iso, -((aFecha(iso).getDay() + 6) % 7));
export const diaCorto = iso => aFecha(iso).toLocaleDateString('es-AR', { weekday: 'short' }).replace('.', '');

// ── Horas ──
const minutos = t => Math.max(0, ((t.hasta ? new Date(t.hasta) : new Date()) - new Date(t.desde)) / 60000);
export const minutosDe = r => (r.tiempos || []).reduce((s, t) => s + minutos(t), 0);
export const corriendo = r => (r.tiempos || []).find(t => !t.hasta);
export const horasTxt = m => { const h = Math.floor(m / 60), x = Math.round(m % 60); return h ? `${h} h${x ? ` ${x} min` : ''}` : `${x} min`; };

// ── Control del auto ──
export const hallazgos = r => Object.entries(r.control || {}).filter(([, c]) => c.e && c.e !== 'bien').map(([punto, c]) => ({ punto, ...c }))
  .sort((a, b) => (b.e === 'urgente') - (a.e === 'urgente'));
export const textoHallazgo = h => (h.nota ? `${h.punto}: ${h.nota}` : h.punto);
export const mensajeControl = r => {
  const h = hallazgos(r), de = e => h.filter(x => x.e === e).map(x => `• ${textoHallazgo(x)}`).join('\n');
  const datos = { nombre: nombreDe(r), auto: r.vehicle || 'tu auto', patente: formatearPatente(r.plate) };
  if (!h.length) return mensaje('controlBien', datos);
  return mensaje('control', { ...datos, detalle: [de('urgente') && `Para hacer ya:\n${de('urgente')}`, de('atencion') && `Para hacer pronto:\n${de('atencion')}`].filter(Boolean).join('\n\n') });
};

export const mensajeListo = r => mensaje('listo', { nombre: nombreDe(r), auto: r.vehicle || 'auto', patente: formatearPatente(r.plate), deuda: saldoDe(r) > 0 ? `El total es ${plata(saldoDe(r))}.` : '' });

// ── Próximo service ──
export const mensajeService = v => mensaje('service', { nombre: nombreDe(v), auto: [v.make, v.model].filter(Boolean).join(' ') || 'auto', patente: formatearPatente(v.plate), service: v.proximo.que && v.proximo.que !== 'Service' ? v.proximo.que.charAt(0).toLowerCase() + v.proximo.que.slice(1) : 'el service' });
export const vehiculoDe = (r, vehicles) => vehicles.find(v => v.id === r.vehicleId) || (r.plate && vehicles.find(v => normalizarPatente(v.plate) === normalizarPatente(r.plate))) || null;
// Todo lo que se le hizo a un auto, lo último primero. Sin ficha cargada, se busca por la patente.
export const historialDe = (v, repairs, vehicles) => repairs.filter(r => { const x = vehiculoDe(r, vehicles); return x ? x.id === v.id : !v.id && normalizarPatente(r.plate) === normalizarPatente(v.plate); }).sort((a, b) => aFecha(b.date) - aFecha(a.date));

// ── Reposición ──
export const cuantoPedir = p => Math.max(1, (Number(p.minStock) || 0) * 2 - (Number(p.quantity) || 0));

// ── Rendimiento del mes, por fecha de entrega ──
export function rendimiento({ repairs, inventory, mecanicos, mes }) {
  const hechas = repairs.filter(r => r.status === 'entregado' && mesDe(r.entregadoEn || r.date) === mes);
  const costo = new Map(inventory.map(p => [p.id, Number(p.cost) || 0]));
  let sinCosto = 0;
  const linea = r => {
    const mano = manoDe(r);
    let repuestos = totalExtras(r), gastado = 0;
    (r.partsUsed || []).forEach(i => { const q = Number(i.qty) || 0, c = costo.get(i.id) || 0; repuestos += (Number(i.cost) || 0) * q; if (c) gastado += c * q; else if (Number(i.cost) > 0) sinCosto++; });
    if (r.precioFijo > 0) repuestos = Math.min(repuestos, r.precioFijo);
    return { total: totalACobrar(r), mano, repuestos, gastado, min: minutosDe(r) };
  };
  const vacio = () => ({ autos: 0, total: 0, mano: 0, repuestos: 0, gastado: 0, min: 0 });
  const sumar = (a, b) => { a.autos++; ['total', 'mano', 'repuestos', 'gastado', 'min'].forEach(k => { a[k] += b[k]; }); };
  const todo = vacio(), por = new Map();
  let dias = 0, conDias = 0;
  hechas.forEach(r => {
    const l = linea(r), n = r.mecanico || 'Sin asignar';
    sumar(todo, l);
    if (!por.has(n)) por.set(n, vacio());
    sumar(por.get(n), l);
    if (r.entregadoEn) { dias += Math.max(0, (aFecha(r.entregadoEn) - aFecha(r.date)) / 864e5); conDias++; }
  });
  return {
    ...todo, sinCosto, dias: conDias ? dias / conDias : null,
    personas: [...por].map(([nombre, x]) => { const p = num(mecanicos.find(m => m.nombre === nombre)?.comision); return { id: nombre, nombre, ...x, comision: x.mano * p / 100, porcentaje: p }; }).sort((a, b) => b.mano - a.mano),
  };
}

export const mensajePedido = (proveedor, items) => mensaje('pedido', { proveedor, lista: items.map(p => `• ${p.pedir} × ${p.name}${p.barcode ? ` (${p.barcode})` : ''}`).join('\n') });
export { plata };

export const kmDe = r => { const n = Number(String(r.km || '').replace(/\D/g, '')); return n ? `${n.toLocaleString('es-AR')} km` : ''; };
// "Pablo, 1 h 20 min". Las horas corregidas al entregar valen más que las del reloj.
export function quienesTrabajaron(r) {
  const por = new Map();
  (r.tiempos || []).forEach(t => por.set(t.quien, (por.get(t.quien) || 0) + minutos(t)));
  if (r.mecanico && !por.has(r.mecanico)) por.set(r.mecanico, 0);
  const l = [...por], con = (n, m) => (m >= 1 ? `${n}, ${horasTxt(m)}` : n);
  if (r.horas > 0) return l.length === 1 ? [con(l[0][0], r.horas * 60)] : [...l.map(([n]) => n), `En total, ${horasTxt(r.horas * 60)}`];
  return l.map(([n, m]) => con(n, m));
}

// Un trabajo contado en dos renglones, aunque se haya anotado poquito.
export function queSeHizo(r) {
  const hechas = (r.tareas || []).filter(t => t.ok).map(t => t.t), repuestos = [...(r.partsUsed || []).map(p => p.name), ...(r.extras || []).map(e => e.desc)].filter(Boolean);
  const partes = [r.description?.trim(), hechas.join(', '), repuestos.length && `Repuestos: ${repuestos.join(', ')}`].filter(Boolean);
  return { titulo: partes[0] || 'Sin detalle', detalle: partes.slice(1).join('. ') };
}
// "Ford Ranger 2020" escrito de corrido.
const DOBLES = ['Alfa Romeo', 'Mercedes-Benz', 'Land Rover', 'Great Wall'];
export function partirAuto(texto) {
  const limpio = texto.trim().replace(/\s+/g, ' '), doble = DOBLES.find(m => new RegExp(`^${m.replace(/[ -]/, '[ -]')}(?= |$)`, 'i').test(limpio));
  const p = (doble ? limpio.slice(doble.length) : limpio).trim().split(' ').filter(Boolean), make = doble || p.shift() || '';
  // El Peugeot 2008 es un modelo, no un año.
  const esModelo = p.length === 1 && p[0] === '2008' && /^peugeot$/i.test(make);
  const year = !esModelo && /^(19|20)\d\d$/.test(p.at(-1) || '') ? p.pop() : '';
  return { make, model: p.join(' '), year };
}
// Si un auto tiene más de una orden sin entregar, la que se está trabajando; entre iguales, la última.
const TURNO = { en_proceso: 0, listo: 2 };
export const abiertaDe = (placa, repairs) => repairs.filter(r => r.status !== 'entregado' && normalizarPatente(r.plate) === normalizarPatente(placa))
  .sort((a, b) => (TURNO[a.status] ?? 1) - (TURNO[b.status] ?? 1) || aFecha(b.date) - aFecha(a.date))[0];
