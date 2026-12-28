// Ponerle precio a un trabajo: un total por todo, o cosa por cosa con lo que ya se sabe.
// Sirve igual para una orden y para un presupuesto.
import { aFecha, itemsLimpios, manoDe, num, renglonesDe, totalItems } from './reglas';
import { BASES, trabajosDe, ultimaVez } from './trabajos';
import { vehiculoDe } from './proceso';

const llano = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
const texto = n => (num(n) ? String(Math.round(num(n) * 100) / 100).replace('.', ',') : '');

// Lo que se edita en pantalla. `solo` es un precio por todo.
export const precioDe = x => {
  const items = renglonesDe(x), fijo = num(x.precioFijo) > 0;
  return { items, mano: texto(x.laborCost), fijo: texto(x.precioFijo), solo: fijo || !(totalItems(items) + num(x.laborCost)) };
};
export const sumaDe = p => totalItems(p.items.map(i => ({ qty: num(i.qty), cost: num(i.cost) }))) + num(p.mano);
export const totalPrecio = p => (p.solo && num(p.fijo) > 0 ? num(p.fijo) : sumaDe(p));
export const guardable = p => ({ partsUsed: itemsLimpios(p.items), extras: [], laborCost: num(p.mano), precioFijo: p.solo ? Math.max(0, num(p.fijo)) : 0 });

// ── Precios que ya se saben ──
const cobrados = ({ repairs, budgets }) => [...repairs, ...budgets].filter(x => !x.historico).sort((a, b) => aFecha(b.createdAt || b.date) - aFecha(a.createdAt || a.date));
export function precioConocido(it, datos) {
  const p = it.id && datos.inventory.find(x => x.id === it.id);
  if (num(p?.salePrice)) return { cost: num(p.salePrice), de: 'Precio de tu stock' };
  const nombre = llano(it.name);
  for (const x of nombre ? cobrados(datos) : []) {
    const igual = renglonesDe(x).find(y => num(y.cost) > 0 && ((it.id && y.id === it.id) || llano(y.name) === nombre));
    if (igual) return { cost: num(igual.cost), de: 'Lo que cobraste la última vez' };
  }
  return num(p?.cost) ? { cost: num(p.cost), de: 'Es lo que te costó: sumale tu ganancia' } : null;
}
// El mismo trabajo en el mismo modelo, la última vez que se cobró.
export function vezAnterior(x, datos) {
  const v = vehiculoDe(x, datos.vehicles), sin = l => l.filter(y => y.id !== x.id && y.budgetId !== x.id && y.repairId !== x.id);
  const id = trabajosDe(x).join();
  return id ? ultimaVez(id, v, { ...datos, repairs: sin(datos.repairs), budgets: sin(datos.budgets) }) : null;
}
export const faltantes = (p, datos) => p.items.filter(i => i.name?.trim() && !num(i.cost) && precioConocido(i, datos)).length;
export function completar(p, x, datos) {
  const items = p.items.map(i => (i.name?.trim() && !num(i.cost) ? { ...i, ...precioConocido(i, datos) } : i));
  const antes = num(p.mano) ? null : vezAnterior(x, datos), mano = antes ? manoDe(antes) : 0;
  return { ...p, items, ...(mano ? { mano: texto(mano), notaMano: 'Lo que cobraste la última vez' } : {}) };
}
// Cambiar el total mueve la mano de obra. Los repuestos no se tocan.
export function conTotal(p, total) {
  const repuestos = sumaDe({ ...p, mano: 0 });
  return total < repuestos ? null : { ...p, mano: texto(total - repuestos), notaMano: '' };
}

// ── Orden y presupuesto unidos ──
const huella = x => JSON.stringify([renglonesDe(x).map(i => [i.id || '', i.name, num(i.qty) || 1, num(i.cost)]), num(x.laborCost), num(x.precioFijo)]);
export const mismoPrecio = (a, b) => huella(a) === huella(b);
// Se cambian juntos solos si venían iguales y nadie se comprometió todavía con ese precio.
export function motivoSeparado({ r, b, aprobado }) {
  if (r.factura || r.facturaPendiente || b.factura) return 'Ya está facturado.';
  if (b.oc || r.oc) return 'Ya tiene orden de compra.';
  if (aprobado || r.aprobado) return 'El cliente ya aprobó ese precio.';
  if (r.status === 'entregado') return 'El auto ya se entregó.';
  return mismoPrecio(r, b) ? '' : 'Hoy no tienen los mismos precios.';
}

// Lo que dice el presupuesto que sale de una orden: el pedido y lo que se anotó, sin los pasos internos de cada trabajo.
export function textoDeOrden(r, jobs = []) {
  const pasos = new Set([...BASES, ...jobs].flatMap(t => t.tareas || []).map(llano)), base = (r.description || '').trim();
  const mas = (r.tareas || []).map(t => t.t).filter(t => t && !pasos.has(llano(t)) && !llano(base).includes(llano(t)));
  return [base, ...mas].filter(Boolean).join('\n');
}
export const pedidos = (r, items) => [...new Set((r?.faltan || []).map(x => x.t).filter(t => t && !items.some(i => llano(i.name) === llano(t))))];
