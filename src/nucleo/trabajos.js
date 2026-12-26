// Trabajos que hace cualquier taller, listos para usar. Traen repuestos y tareas; el precio sale de lo que ya cobraste.
import { aFecha, buscar, num, totalDe } from './reglas';
import { vehiculoDe } from './proceso';
import { mismoModelo } from './modelos';

export const BASES = [
  { id: 'service', name: 'Service', es: /\bservi(ce|cio)\b|cambio\s+(de\s+)?aceite(?!\s+(de\s+)?(la\s+)?(caja|dif|direc))/i, description: 'Service: cambio de aceite y filtros', items: ['Aceite de motor', 'Filtro de aceite', 'Filtro de aire', 'Filtro de combustible', 'Filtro de habitáculo'], tareas: ['Cambiar aceite y filtro de aceite', 'Revisar filtros de aire, combustible y habitáculo', 'Controlar niveles y pérdidas', 'Controlar frenos y cubiertas'] },
  { id: 'pastillas', name: 'Pastillas de freno', es: /pastillas/i, description: 'Cambio de pastillas de freno', items: ['Pastillas de freno'], tareas: ['Medir espesor y alabeo de los discos', 'Limpiar y engrasar pernos de cáliper', 'Cambiar pastillas', 'Controlar líquido y probar en la calle'] },
  { id: 'discos', name: 'Discos y pastillas', es: /discos?\s+(y\s+pastillas|de\s+freno)|pastillas\s+y\s+discos|rectifica\w*\s+(de\s+)?discos/i, description: 'Cambio de discos y pastillas de freno', items: ['Discos de freno', 'Pastillas de freno'], tareas: ['Limpiar mazas', 'Cambiar discos y pastillas', 'Engrasar pernos de cáliper', 'Probar en la calle'] },
  { id: 'embrague', name: 'Embrague', es: /embrague/i, description: 'Cambio de embrague completo', items: ['Kit de embrague', 'Aceite de caja'], tareas: ['Bajar caja', 'Revisar volante y retén de cigüeñal', 'Cambiar placa, disco y ruleman', 'Purgar o regular', 'Probar en la calle'] },
  { id: 'distribucion', name: 'Distribución', es: /distribuci[oó]n/i, description: 'Cambio de distribución y bomba de agua', items: ['Kit de distribución', 'Bomba de agua', 'Refrigerante'], tareas: ['Poner a punto y trabar', 'Cambiar correa, tensores y bomba de agua', 'Girar el motor a mano dos vueltas y controlar el punto', 'Purgar el refrigerante'] },
  { id: 'bujias', name: 'Bujías y cables', es: /buj[ií]as/i, description: 'Cambio de bujías y cables', items: ['Bujías', 'Cables de bujía'], tareas: ['Controlar luz de bujías', 'Cambiar bujías y cables', 'Ajustar con torque'] },
  { id: 'bateria', name: 'Batería', es: /bater[ií]a/i, description: 'Cambio de batería', items: ['Batería'], tareas: ['Limpiar bornes', 'Cambiar batería', 'Medir carga del alternador'] },
  { id: 'tren', name: 'Tren delantero', es: /tren delantero|r[oó]tulas?|extremos?/i, description: 'Reparación de tren delantero', items: ['Extremos de dirección', 'Rótulas', 'Bujes de parrilla', 'Bieletas'], tareas: ['Revisar juegos con el auto levantado', 'Cambiar lo que tenga juego', 'Alinear y balancear'] },
  { id: 'amortiguadores', name: 'Amortiguadores', es: /amortiguador/i, description: 'Cambio de amortiguadores', items: ['Amortiguadores', 'Crapodinas y topes'], tareas: ['Cambiar amortiguadores, topes y crapodinas', 'Alinear'] },
];
export const baseDe = id => BASES.find(b => b.id === id);

// Lo guardado manda. En lo viejo se deduce del texto, solo si habla de un único trabajo.
export function trabajosDe(x) {
  const texto = x.description || '', puestos = (x.trabajos || []).filter(baseDe);
  if (puestos.length) return !puestos.includes('service') && baseDe('service').es.test(texto) ? [...puestos, 'service'] : puestos;
  const ids = BASES.filter(b => b.es.test(texto)).map(b => b.id);
  // Discos ya incluye las pastillas.
  return ids.includes('discos') ? ids.filter(i => i !== 'pastillas') : ids;
}
export const esService = r => trabajosDe(r).includes('service');

const renglones = x => [...(x.partsUsed || []), ...(x.extras || []).map(e => ({ name: e.desc, qty: Number(e.qty) || 1, cost: num(e.price) }))];
export function ultimaVez(id, v, { repairs, budgets, vehicles }) {
  if (!v?.make || !v?.model) return null;
  return [...repairs, ...budgets].filter(x => !x.historico && totalDe(x) > 0 && trabajosDe(x).join() === id && mismoModelo(vehiculoDe(x, vehicles) || {}, v))
    .sort((a, b) => aFecha(b.createdAt || b.date) - aFecha(a.createdAt || a.date))[0] || null;
}

const precioHoy = p => Number(p.salePrice) || Number(p.cost) || 0;
const alDia = (items, inventory) => items.map(i => { const p = i.id && inventory.find(x => x.id === i.id); return { ...i, cost: (p && precioHoy(p)) || i.cost }; });
// Del stock solo se toma el que es seguro de ese modelo.
function delStock(nombre, v, inventory) {
  const p = v?.model && inventory.filter(x => buscar(nombre, x.name) && buscar(v.model.trim(), `${x.name} ${x.description || ''}`));
  return p?.length === 1 ? { id: p[0].id, name: p[0].name, qty: 1, cost: precioHoy(p[0]) } : { name: nombre, qty: 1, cost: '' };
}

// Lo que carga un trabajo en un presupuesto: el propio si existe, si no el de fábrica con el último precio.
export function cargarTrabajo(t, v, datos) {
  const { inventory } = datos;
  if (!t.es) return { id: t.base || t.id, items: alDia(t.partsUsed || [], inventory), laborCost: num(t.laborCost), description: t.description || t.name, tareas: t.tareas || baseDe(t.base)?.tareas || [] };
  const antes = ultimaVez(t.id, v, datos);
  return { id: t.id, base: true, antes, description: t.description, tareas: t.tareas, laborCost: antes ? num(antes.laborCost) : 0, items: antes ? alDia(renglones(antes), inventory) : t.items.map(n => delStock(n, v, inventory)) };
}

// Órdenes con precio que todavía no son un trabajo armado: se pueden guardar como modelo.
export const paraArmar = (repairs, jobs) => repairs.filter(r => !r.historico && totalDe(r) > 0 && r.description?.trim() && !jobs.some(j => j.deOrden === r.id)).sort((a, b) => aFecha(b.date) - aFecha(a.date)).slice(0, 8);
const mayusculas = t => t.replace(/(^|\s)\p{Ll}/gu, m => m.toUpperCase());
const nombreDe = r => {
  const ids = trabajosDe(r), auto = (r.vehicle || '').trim().replace(/\s+\d{4}$/, '').replace(/\s+/g, ' ');
  return ids.length === 1 ? `${baseDe(ids[0]).name} ${mayusculas(auto)}`.trim() : r.description.trim().split('\n')[0].slice(0, 60).trim();
};
export const desdeOrden = r => ({ deOrden: r.id, name: nombreDe(r), description: r.description.trim(), laborCost: Number(r.laborCost) || 0, partsUsed: renglones(r), tareas: (r.tareas || []).map(t => t.t) });
export const desdeBase = b => ({ base: b.id, name: b.name, description: b.description, laborCost: 0, partsUsed: b.items.map(name => ({ name, qty: 1, cost: '' })), tareas: b.tareas });
