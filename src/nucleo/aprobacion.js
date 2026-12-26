// El presupuesto que aprueba el cliente desde su teléfono. Se guarda una copia de lo que se mandó:
// si después se cambia un precio, queda claro qué aprobó.
import { formatearPatente, num, plata, totalDe } from './reglas';

// Solo lo que el cliente puede ver. Ni costos, ni notas internas, ni teléfonos de nadie más que el taller.
export function datosCliente(b, empresa = {}, fotos = []) {
  const conPrecio = b.showDetail !== false, mano = Number(b.laborCost) || 0;
  const item = (n, q, precio) => ({ n: n || '', q: Number(q) || 1, ...(conPrecio ? { t: Math.round((Number(precio) || 0) * (Number(q) || 1)) } : {}) });
  return {
    taller: empresa.nombre || 'Taller', tel: empresa.telefono || '', numero: num(b.budgetNumber) || '',
    cliente: (b.clientName || '').trim().split(/\s+/)[0], auto: b.vehicle || '', patente: formatearPatente(b.plate), detalle: b.description || '',
    items: [...(b.partsUsed || []).map(x => item(x.name, x.qty, x.cost)), ...(b.extras || []).map(x => item(x.desc, x.qty, x.price)), ...(mano ? [item('Mano de obra', 1, mano)] : [])],
    total: Math.round(totalDe(b)), fotos: [...fotos].sort().slice(0, 8),
  };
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
export const respuestas = (budgets, aprobaciones) => budgets.filter(b => !b.repairId).map(b => ({ b, a: ultimaDe(b, aprobaciones) }))
  .filter(({ a }) => a?.respuesta && !a.visto).sort((x, y) => (y.a.fecha || '').localeCompare(x.a.fecha || ''));

export const mensajeAprobar = (b, a, empresa = {}) => {
  const n = (b.clientName || '').trim().split(/\s+/)[0];
  return `Hola${n ? ` ${n}` : ''}, te paso el presupuesto${empresa.nombre ? ` de ${empresa.nombre}` : ''} para tu ${b.vehicle || 'auto'}: ${plata(a.total)}.\nLo ves y lo aprobás acá:\n${linkDe(a)}`;
};
