// El recorrido del auto por el taller: turno, recepción, control, tareas, horas y próximo service.
import { aFecha, diaISO, hoyISO, mesDe, normalizarPatente, num, totalACobrar, totalExtras, plata, formatearPatente } from './reglas';

export const NAFTA = ['Reserva', '1/4', '1/2', '3/4', 'Lleno'];
export const OBJETOS = ['Auxilio', 'Crique', 'Llave de ruedas', 'Matafuego', 'Balizas', 'Estéreo', 'Cédula', 'Llave de repuesto'];
export const CONTROLES = ['Frenos', 'Líquido de frenos', 'Aceite', 'Refrigerante', 'Pérdidas', 'Batería', 'Correas', 'Filtros', 'Neumáticos', 'Tren delantero', 'Amortiguadores', 'Luces', 'Escape', 'Limpiaparabrisas', 'Aire acondicionado'];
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
  const auto = `${r.vehicle || 'tu auto'}${r.plate ? ` (${formatearPatente(r.plate)})` : ''}`;
  if (!h.length) return `Hola ${(r.clientName || '').split(' ')[0]}, revisamos ${auto} y está todo bien.`;
  return [`Hola ${(r.clientName || '').split(' ')[0]}, revisamos ${auto}.`, de('urgente') && `Para hacer ya:\n${de('urgente')}`, de('atencion') && `Para hacer pronto:\n${de('atencion')}`, '¿Querés que te pasemos presupuesto?'].filter(Boolean).join('\n\n');
};

// ── Próximo service ──
export const paraLlamar = vehicles => vehicles.filter(v => v.proximo?.fecha && v.proximo.fecha <= sumarDias(hoyISO(), 15)).sort((a, b) => a.proximo.fecha.localeCompare(b.proximo.fecha));
export const mensajeService = v => `Hola ${(v.clientName || '').split(' ')[0]}, a tu ${[v.make, v.model].filter(Boolean).join(' ') || 'auto'}${v.plate ? ` (${formatearPatente(v.plate)})` : ''} ya le toca ${v.proximo.que ? v.proximo.que.charAt(0).toLowerCase() + v.proximo.que.slice(1) : 'el service'}. ¿Querés que te demos un turno?`;
export const vehiculoDe = (r, vehicles) => vehicles.find(v => v.id === r.vehicleId) || (r.plate && vehicles.find(v => normalizarPatente(v.plate) === normalizarPatente(r.plate))) || null;

// ── Reposición ──
export const cuantoPedir = p => Math.max(1, (Number(p.minStock) || 0) * 2 - (Number(p.quantity) || 0));

// ── Rendimiento del mes, por fecha de entrega ──
export function rendimiento({ repairs, inventory, mecanicos, mes }) {
  const hechas = repairs.filter(r => r.status === 'entregado' && mesDe(r.entregadoEn || r.date) === mes);
  const costo = new Map(inventory.map(p => [p.id, Number(p.cost) || 0]));
  let sinCosto = 0;
  const linea = r => {
    const mano = Number(r.laborCost) || 0;
    let repuestos = totalExtras(r), gastado = 0;
    (r.partsUsed || []).forEach(i => { const q = Number(i.qty) || 0, c = costo.get(i.id) || 0; repuestos += (Number(i.cost) || 0) * q; if (c) gastado += c * q; else if (Number(i.cost) > 0) sinCosto++; });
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

export const mensajePedido = (proveedor, items) => `Hola${proveedor ? ` ${proveedor}` : ''}, necesito:\n${items.map(p => `• ${p.pedir} × ${p.name}${p.barcode ? ` (${p.barcode})` : ''}`).join('\n')}\n¿Me pasás precio y si tenés?`;
export { plata };
