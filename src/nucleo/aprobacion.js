// El presupuesto que aprueba el cliente desde su teléfono. Se guarda una copia de lo que se mandó:
// si después se cambia un precio, queda claro qué aprobó.
import { PRESUPUESTO, mensaje, presupuestoCfg } from './config';
import { disenoDe, seVe, textoDe } from './diseno';
import { formatearPatente, llevaMano, num, plata, precioFijoDe, renglonesDe, totalDe } from './reglas';

// Solo lo que el cliente puede ver. Ni costos, ni notas internas, ni teléfonos de nadie más que el taller.
export function datosCliente(b, empresa = {}, fotos = []) {
  const mano = Number(b.laborCost) || 0, c = presupuestoCfg(), d = disenoDe(b), conPrecio = d.detalle === 'todo' && !precioFijoDe(b), libre = d.detalle === 'texto';
  const texto = k => (seVe(d, k) ? textoDe(k, b, d, c) : ''), cond = texto('cond').split('\n').filter(x => x.trim()), pie = texto('pie');
  const item = (n, q, precio) => ({ n: n || '', q: Number(q) || 1, ...(conPrecio ? { t: Math.round((Number(precio) || 0) * (Number(q) || 1)) } : {}) });
  return {
    taller: empresa.nombre || 'Taller', tel: empresa.telefono || '', numero: num(b.budgetNumber) || '',
    cliente: (b.clientName || '').trim().split(/\s+/)[0], auto: b.vehicle || '', patente: formatearPatente(b.plate), detalle: [b.description, libre && textoDe('libre', b, d, c)].filter(Boolean).join('\n\n'),
    items: libre ? [] : [...(b.partsUsed || []).map(x => item(x.name, x.qty, x.cost)), ...(b.extras || []).map(x => item(x.desc, x.qty, x.price)), ...(mano || (precioFijoDe(b) && renglonesDe(b).length) ? [item(c.mano, 1, mano)] : [])],
    total: Math.round(totalDe(b)), fotos: [...fotos].sort().slice(0, 8),
    ...(pie !== PRESUPUESTO.pie ? { pie } : {}), ...(cond.length ? { condiciones: cond } : {}),
  };
}
// Cambiar un texto en Ajustes no vuelve viejo lo que ya se mandó: importan el trabajo y los precios.
export function cambioDesde(antes, ahora, b) {
  const igual = t => { const { pie: _p, condiciones: _c, ...d } = JSON.parse(t); if (llevaMano(b) && d.items.length) d.items[d.items.length - 1].n = ''; return JSON.stringify(d); };
  return antes !== ahora && igual(antes) !== igual(ahora);
}

export const nuevaClave = () => {
  const L = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  let s = '';
  while (s.length < 24) for (const n of crypto.getRandomValues(new Uint8Array(32))) if (n < L.length * 4 && s.length < 24) s += L[n % L.length];
  return s;
};
export const linkDe = a => `${location.origin}/presupuesto.html#${a.id}`;

// Vale el último que se mandó.
export const ultimaDe = (b, aprobaciones) => aprobaciones.filter(a => a.budgetId === b?.id && !a.anulado).sort((x, y) => (y.enviado || '').localeCompare(x.enviado || ''))[0];
export const respuestas = (budgets, aprobaciones) => budgets.filter(b => !b.repairId || b.deOrden).map(b => ({ b, a: ultimaDe(b, aprobaciones) }))
  .filter(({ a }) => a?.respuesta && !a.visto).sort((x, y) => (y.a.fecha || '').localeCompare(x.a.fecha || ''));

export const mensajeAprobar = (b, a, empresa = {}) => mensaje('aprobar', { nombre: (b.clientName || '').trim().split(/\s+/)[0], taller: empresa.nombre || 'nuestro taller', auto: b.vehicle || 'auto', total: plata(a.total), link: linkDe(a) });
