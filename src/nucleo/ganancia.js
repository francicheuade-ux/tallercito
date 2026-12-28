// Lo que deja cada trabajo de verdad: lo cobrado sin IVA, menos repuestos, horas y comisión.
import { IVA, aFecha, ivaDe, manoDe, mesDe, num, ordenDeOrganismo, totalACobrar } from './reglas';
import { minutosDe } from './proceso';

// Solo la Factura A deja descontar el IVA de lo que compraste. Sin compra cargada se supone que hubo.
const recuperaIva = (id, purchases) => {
  const c = purchases.filter(p => (p.items || []).some(i => i.id === id)).sort((a, b) => aFecha(b.fecha) - aFecha(a.fecha))[0];
  return !c || c.comprobante === 'Factura A';
};

export const horasDe = r => (r.horas > 0 ? r.horas : minutosDe(r) / 60);

export function gananciaDe(r, { inventory, purchases, config }) {
  const cobrado = totalACobrar(r), iva = ivaDe(cobrado), sinCosto = [];
  let repuestos = 0, sinPrecio = 0;
  (r.partsUsed || []).forEach(it => {
    const q = Number(it.qty) || 0, costo = num(it.compra) || Number(inventory.find(p => p.id === it.id)?.cost) || 0;
    if (!costo) { if (q && it.name) sinCosto.push(it.name); return; }
    if (r.precioFijo > 0 && !num(it.cost)) sinPrecio += q * costo;
    repuestos += q * (recuperaIva(it.id, purchases) ? costo / (1 + IVA / 100) : costo);
  });
  (r.extras || []).forEach(e => sinCosto.push(e.desc));
  const horas = horasDe(r), costoHora = num(config?.costoHora);
  const pct = num((config?.mecanicos || []).find(m => m.nombre === r.mecanico)?.comision);
  const mano = horas * costoHora, comision = Math.max(0, manoDe(r) - sinPrecio) * pct / 100;
  const neto = cobrado - iva, queda = neto - repuestos - mano - comision;
  const sinHoras = horas < 1 / 60;
  return { cobrado, iva, neto, repuestos, horas, mano, comision, queda, margen: neto ? queda / neto * 100 : 0, sinCosto, sinHoras, sinCostoHora: !costoHora, completa: !sinCosto.length && !sinHoras && !!costoHora };
}

export function gananciaDelMes({ repairs, clients, mes, ...d }) {
  const filas = repairs.filter(r => !r.historico && r.status === 'entregado' && mesDe(r.entregadoEn || r.date) === mes && totalACobrar(r) > 0)
    .map(r => ({ id: r.id, r, organismo: ordenDeOrganismo(r, clients), ...gananciaDe(r, d) })).sort((a, b) => b.queda - a.queda);
  const sumar = l => { const neto = l.reduce((s, x) => s + x.neto, 0), queda = l.reduce((s, x) => s + x.queda, 0), horas = l.reduce((s, x) => s + x.horas, 0); return { n: l.length, neto, queda, horas, margen: neto ? queda / neto * 100 : 0, completa: l.every(x => x.completa) }; };
  return { filas, todo: sumar(filas), organismos: sumar(filas.filter(x => x.organismo)), particulares: sumar(filas.filter(x => !x.organismo)), incompletas: filas.filter(x => x.sinCosto.length || x.sinHoras).length };
}
