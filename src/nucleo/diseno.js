// Cómo se ve la hoja del presupuesto: qué bloques lleva, en qué orden y con qué textos.
// Cada taller tiene sus modelos. Un presupuesto usa el que le toca, o guarda su propia versión.
import { leer } from './almacen';
import { completar, condiciones, presupuestoCfg } from './config';
import { aFecha, esOrganismo, formatearPatente, plata, precioFijoDe, totalDe } from './reglas';

export const BLOQUES = { enc: 'Encabezado', dest: 'Destinatario', auto: 'Cliente y vehículo', desc: 'Trabajo', deta: 'Detalle', tot: 'Total', cond: 'Condiciones', pie: 'Aclaración al pie', fir: 'Firma' };
export const DETALLES = [{ id: 'todo', titulo: 'Con precios' }, { id: 'sin', titulo: 'Solo el total' }, { id: 'texto', titulo: 'Texto libre' }];
// Lo que se puede escribir en cada modelo y se completa con los datos de cada presupuesto.
export const DATOS = { cliente: 'Cliente', dependencia: 'Dependencia', auto: 'Vehículo', patente: 'Patente', numero: 'Número', total: 'Total', vence: 'Vencimiento' };

const bloques = (...sin) => Object.keys(BLOQUES).map(id => ({ id, ver: !sin.includes(id) }));
const FABRICA = [
  { id: 'organismo', nombre: 'Municipalidad', para: 'organismo', detalle: 'todo', color: '', textos: {}, bloques: bloques() },
  { id: 'particular', nombre: 'Particular', para: 'particular', detalle: 'todo', color: '', textos: {}, bloques: bloques('dest') },
];
export const deFabrica = id => FABRICA.find(m => m.id === id);
export const modelos = () => {
  const g = leer().config.tallerConfig?.modelosPresupuesto || [];
  return [...FABRICA.map(m => g.find(x => x.id === m.id) || m), ...g.filter(x => !deFabrica(x.id))];
};

export const deOrganismo = b => esOrganismo(leer().clients.find(c => c.id === b.clientId) || { name: b.clientName }) || !!b.oc;
export const modeloPara = organismo => modelos().find(m => m.para === (organismo ? 'organismo' : 'particular')) || modelos()[0];

// Un presupuesto guarda solo el modelo elegido, o la hoja entera si se cambió algo en él.
export function disenoDe(b, organismo = deOrganismo(b)) {
  const m = modelos().find(x => x.id === b.diseno?.modelo) || modeloPara(organismo);
  const d = b.diseno?.bloques ? { ...b.diseno, modelo: m.id } : { modelo: m.id, detalle: m.detalle, color: m.color, textos: m.textos, bloques: m.bloques };
  // Los de antes guardaban aparte que no se muestren los precios.
  return !b.diseno?.bloques && b.showDetail === false && d.detalle === 'todo' ? { ...d, detalle: 'sin' } : d;
}
export const seVe = (d, id) => d.bloques.some(x => x.id === id && x.ver);

export function datosDe(b, c = presupuestoCfg()) {
  const dias = Math.round(Number(c.validez)) || 0, v = new Date(aFecha(b.date || b.createdAt) || new Date());
  v.setDate(v.getDate() + dias);
  return { cliente: b.clientName || '', dependencia: b.dependencia || '', auto: b.vehicle || '', patente: formatearPatente(b.plate), numero: b.budgetNumber || '', total: plata(totalDe(b)), vence: dias > 0 ? v.toLocaleDateString('es-AR') : '' };
}

const renglones = b => [...(b.partsUsed || []).map(x => [x.name, x.qty]), ...(b.extras || []).map(x => [x.desc, x.qty])].map(([n, q]) => (Number(q) > 1 ? `${n} (${String(q).replace('.', ',')})` : n));
const base = (k, b, c) => ({
  titulo: b.budgetNumber ? 'Presupuesto N.º {numero}' : 'Presupuesto', dest: 'Sres. {cliente}\n{dependencia}', tot: 'Total', cond: condiciones(b, c).join('\n'), pie: c.pie, fir: c.firma,
  libre: [...renglones(b), ...(Number(b.laborCost) || (precioFijoDe(b) && renglones(b).length) ? [c.mano] : [])].join('\n'),
}[k] || '');
// Sin completar, para escribir un modelo viendo qué datos lleva.
export const crudoDe = (k, b, d, c = presupuestoCfg()) => d.textos?.[k] ?? base(k, b, c);
export const textoDe = (k, b, d, c = presupuestoCfg()) => completar(crudoDe(k, b, d, c), datosDe(b, c));

// Lo que se escribió sobre la hoja vuelve a quedar atado a los datos: si después cambia el cliente, cambia el texto.
function conDatos(t, datos) {
  Object.entries(datos).filter(([, v]) => v.length > 3).sort((x, y) => y[1].length - x[1].length).forEach(([k, v]) => {
    t = t.replace(new RegExp(`(?<![\\p{L}\\d{])${v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\d]|[.,]\\d)`, 'gu'), `{${k}}`);
  });
  return t;
}
export function conTexto(d, k, escrito, b, c = presupuestoCfg()) {
  const t = escrito.replace(/\u00a0/g, ' ').replace(/\r/g, '').trim(), datos = datosDe(b, c);
  const { [k]: _viejo, ...otros } = d.textos || {};
  const plano = s => completar(s, datos).replace(/\u00a0/g, ' ');
  return { ...d, textos: plano(base(k, b, c)) === plano(t) ? otros : { ...otros, [k]: conDatos(t, Object.fromEntries(Object.entries(datos).map(([n, v]) => [n, v.replace(/\u00a0/g, ' ')]))) } };
}

const pelado = d => JSON.stringify([d.detalle, d.color || '', d.bloques.map(x => [x.id, x.ver]), Object.entries(d.textos || {}).sort()]);
export const mismaHoja = (a, b) => pelado(a) === pelado(b);
// Lo que se guarda en el presupuesto.
export function paraGuardar(d, b) {
  const m = modelos().find(x => x.id === d.modelo);
  if (m && mismaHoja(m, d)) return m.id === modeloPara(deOrganismo(b)).id ? null : { modelo: m.id };
  return { modelo: d.modelo, detalle: d.detalle, color: d.color || '', textos: d.textos || {}, bloques: d.bloques.map(({ id, ver }) => ({ id, ver })) };
}
