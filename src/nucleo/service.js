// A qué autos les toca el service: por fecha o por kilómetros, lo que llegue primero.
import { aFecha, descripcionVehiculo, diaISO, esOrganismo, formatearPatente, hoyISO, num } from './reglas';
import { mensajeService, sumarDias, sumarMeses, vehiculoDe } from './proceso';
import { esService } from './trabajos';

export const CADA = { km: 10000, meses: 12 };
export const intervalo = taller => ({ km: num(taller?.service?.km) || CADA.km, meses: num(taller?.service?.meses) || CADA.meses });
const DIA = 864e5;
const POR_DIA = 40; // Unos 15.000 km por año, si no hay dos lecturas para calcularlo.
const kmTxt = n => `${Math.round(n).toLocaleString('es-AR')} km`;

export function proximoService(v, ordenes, cada) {
  const hechas = ordenes.filter(r => r.status !== 'pendiente').sort((a, b) => aFecha(a.date) - aFecha(b.date));
  const ultimo = hechas.filter(esService).at(-1);
  if (!ultimo) return null;
  const cuando = aFecha(ultimo.entregadoEn || ultimo.date), porFecha = sumarMeses(diaISO(cuando), cada.meses);
  const lecturas = ordenes.filter(r => num(r.km) > 0).map(r => ({ t: +aFecha(r.date), km: num(r.km) })).sort((a, b) => a.t - b.t);
  const base = num(ultimo.km);
  if (!base) return { fecha: porFecha, que: 'Service', motivo: `el último fue el ${cuando.toLocaleDateString('es-AR')}` };
  const a = lecturas[0], z = lecturas.at(-1), dias = (z.t - a.t) / DIA;
  // Con pocos días de diferencia, o un kilometraje mal cargado, el promedio no sirve.
  const medido = dias >= 20 && z.km > a.km ? (z.km - a.km) / dias : 0, porDia = medido >= 2 && medido <= 600 ? medido : POR_DIA;
  const meta = base + cada.km, falta = meta - z.km;
  const porKm = falta <= 0 ? diaISO(new Date(z.t)) : diaISO(new Date(z.t + Math.min(falta / porDia, 3650) * DIA));
  return porKm < porFecha ? { fecha: porKm, que: 'Service', km: meta, estimado: falta > 0, motivo: falta <= 0 ? `ya pasó los ${kmTxt(meta)}` : `calculamos que llega a los ${kmTxt(meta)}` }
    : { fecha: porFecha, que: 'Service', km: meta, motivo: `pasa${cada.meses === 12 ? ' un año' : `n ${cada.meses} meses`} del último` };
}

// Lo que anotó el taller a mano manda, salvo que el auto ya haya pasado los kilómetros.
export function paraLlamar({ vehicles, repairs, taller, dias = 15 }) {
  const cada = intervalo(taller), tope = sumarDias(hoyISO(), dias), de = new Map();
  repairs.forEach(r => { const v = vehiculoDe(r, vehicles); if (v) de.set(v.id, [...(de.get(v.id) || []), r]); });
  return vehicles.map(v => {
    const suyas = de.get(v.id) || [], solo = proximoService(v, suyas, cada), propio = v.proximo?.fecha ? v.proximo : null;
    const callado = v.avisado && v.avisado > sumarDias(hoyISO(), -90);
    const p = propio ? (solo && solo.km && !solo.estimado && solo.fecha < propio.fecha && !callado ? solo : propio) : callado ? null : solo;
    // Si ya está adentro del taller, no hay que llamarlo.
    return p && p.fecha <= tope && !suyas.some(r => r.status !== 'entregado') ? { ...v, proximo: p } : null;
  }).filter(Boolean).sort((a, b) => a.proximo.fecha.localeCompare(b.proximo.fecha));
}

// Un cliente con varios autos recibe un solo mensaje.
export function porCliente(lista) {
  const m = new Map();
  lista.forEach(v => { const k = v.clientId || `auto-${v.id}`; m.set(k, [...(m.get(k) || []), v]); });
  return [...m.values()];
}
export const mensajeServices = autos => (autos.length === 1 ? mensajeService(autos[0])
  : `Hola${esOrganismo({ name: autos[0].clientName }) ? '' : ` ${(autos[0].clientName || '').split(' ')[0]}`}, a estos vehículos ya les toca el service:\n${autos.map(v => `• ${[descripcionVehiculo(v), formatearPatente(v.plate), v.interno && `interno ${v.interno}`].filter(Boolean).join(', ')}`).join('\n')}\n¿Coordinamos los turnos?`);
