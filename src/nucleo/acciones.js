// Todo lo que cambia datos pasa por acá. Cada acción arma su lista de cambios y se aplica junta.
import { demo, leer, aplicar, nuevoId, AHORA, sumar, agregar, quitar, cifrarClave } from './almacen';
import { nuevaClave, ultimaDe } from './aprobacion';
import { baseDe, esService } from './trabajos';
import { tareaDe } from './dictado';
import { lugaresDe, mismoLugar, nombreLugar } from './lugares';
import { totalItems, totalDe, pagadoDe, totalACobrar, hoyISO, num, normalizarPatente, formatearPatente, descripcionVehiculo } from './reglas';

const quien = () => (leer().modo && leer().mecanico) || leer().sesion?.name || '';
const buscarEn = (tabla, id) => leer()[tabla].find(x => x.id === id);

// ── Stock ──
function moverStock(id, delta, motivo, extra = {}) {
  const p = buscarEn('inventory', id);
  if (!p || !delta) return [];
  return [
    { update: `inventory/${id}`, datos: { quantity: sumar(delta), ...extra } },
    { set: `stock_history/${nuevoId('stock_history')}`, datos: { productId: id, productName: p.name || '', delta, reason: motivo, date: AHORA, user: quien() } },
  ];
}

const cantidades = items => {
  const m = {};
  (items || []).forEach(it => { if (it.id) m[it.id] = (m[it.id] || 0) + (Number(it.qty) || 0); });
  return m;
};
// Descuenta del stock la diferencia entre lo que la orden usaba y lo que usa ahora.
function diferenciaStock(antes, despues, motivo) {
  const a = cantidades(antes), b = cantidades(despues);
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap(id => moverStock(id, (a[id] || 0) - (b[id] || 0), motivo));
}

// Guarda en la orden lo que costó cada repuesto ese día: si después sube, la ganancia no cambia.
const conCompra = (items, antes = []) => (items || []).map(it => {
  if (num(it.compra) || !it.id) return it;
  const compra = num(antes?.find(x => x.id === it.id)?.compra) || num(buscarEn('inventory', it.id)?.cost);
  return compra ? { ...it, compra } : it;
});

const totales = x => ({ partsCost: totalItems(x.partsUsed), totalCost: totalDe(x) });
const estadoPago = r => {
  const total = totalACobrar(r), pagado = pagadoDe(r);
  return pagado > 0 && pagado >= total ? 'pagado' : pagado > 0 ? 'señado' : 'debe';
};
const etapaSegunOrden = r => (r.paymentStatus === 'pagado' ? 'cobrado' : r.factura ? 'facturado' : 'trabajo');

// ── Órdenes de trabajo ──
export async function crearOrden(t, opsExtra = () => []) {
  const id = nuevoId('repairs');
  await aplicar(n => {
    const orderNumber = `ORD-${String(n).padStart(4, '0')}`;
    const orden = {
      plate: '', vehicle: '', km: '', clientId: '', clientName: '', clientPhone: '', vehicleId: '', interno: '', dependencia: '',
      description: '', notes: '', status: 'pendiente', payments: [], partsUsed: [], laborCost: 0, ...t,
    };
    orden.partsUsed = conCompra(orden.partsUsed);
    return [
      { set: `repairs/${id}`, datos: { ...orden, ...totales(orden), paymentStatus: 'debe', orderNumber, date: AHORA, ...(orden.status === 'listo' ? { listoEn: AHORA } : orden.status === 'entregado' ? { entregadoEn: AHORA } : {}), createdBy: quien() } },
      ...diferenciaStock([], orden.partsUsed, `Orden ${n}`),
      ...opsExtra(id, orderNumber),
    ];
  }, 'orderCounter');
  return id;
}

function opsOrden(id, cambios) {
  const r = buscarEn('repairs', id);
  if (cambios.partsUsed) cambios = { ...cambios, partsUsed: conCompra(cambios.partsUsed, r.partsUsed) };
  const nueva = { ...r, ...cambios };
  const datos = { ...cambios, updatedBy: quien() };
  if (['partsUsed', 'laborCost', 'precioFijo', 'extras'].some(k => k in cambios)) Object.assign(datos, totales(nueva));
  const conTotal = { ...nueva, ...datos };
  // Una orden vieja marcada "pagada" sin monto cargado se respeta.
  if (pagadoDe(r) > 0) datos.paymentStatus = estadoPago(conTotal);
  if (cambios.status === 'entregado' && r.status !== 'entregado') datos.entregadoEn = AHORA;
  if (cambios.status === 'listo' && r.status !== 'listo') datos.listoEn = AHORA;
  // Al terminar o entregar, el reloj no puede seguir corriendo.
  if (['listo', 'entregado'].includes(cambios.status) && (nueva.tiempos || []).some(t => !t.hasta)) datos.tiempos = nueva.tiempos.map(t => (t.hasta ? t : { ...t, hasta: new Date().toISOString() }));
  const ops = [{ update: `repairs/${id}`, datos }];
  if (cambios.partsUsed) ops.push(...diferenciaStock(r.partsUsed, cambios.partsUsed, `Orden ${r.orderNumber || ''}`));
  return ops;
}
export const actualizarOrden = (id, cambios) => aplicar(opsOrden(id, cambios));

// ── El reloj de cada mecánico ──
const cerrarReloj = (r, nombre, ahora) => (r.tiempos || []).map(t => (t.hasta || (nombre && t.quien !== nombre) ? t : { ...t, hasta: ahora }));
export const relojDe = (r, nombre) => (r.tiempos || []).find(t => !t.hasta && t.quien === nombre);
const conReloj = (r, nombre, ahora) => ({
  tiempos: [...cerrarReloj(r, nombre, ahora), { quien: nombre, desde: ahora }],
  ...(['pendiente', 'listo'].includes(r.status) ? { status: 'en_proceso' } : {}), ...(r.mecanico ? {} : { mecanico: nombre }),
});
// Nadie trabaja en dos autos a la vez: al arrancar uno, se paran los suyos en los demás.
const pararOtros = (id, nombre, ahora) => leer().repairs.filter(r => r.id !== id && relojDe(r, nombre)).map(r => ({ update: `repairs/${r.id}`, datos: { tiempos: cerrarReloj(r, nombre, ahora) } }));
export function arrancarReloj(id, nombre) {
  const ahora = new Date().toISOString();
  return aplicar([...pararOtros(id, nombre, ahora), { update: `repairs/${id}`, datos: { ...conReloj(buscarEn('repairs', id), nombre, ahora), updatedBy: quien() } }]);
}
export const pararReloj = (id, nombre) => aplicar([{ update: `repairs/${id}`, datos: { tiempos: cerrarReloj(buscarEn('repairs', id), nombre, new Date().toISOString()), updatedBy: quien() } }]);

// Lo dictado, traducido a cambios de la orden. partes: [{ tipo, t }], ver dictado.js.
function cambiosDictado(r, partes, nombre, juntar) {
  const ahora = new Date().toISOString(), hay = tipo => partes.some(p => p.tipo === tipo);
  const de = tipo => partes.filter(p => p.tipo === tipo && p.t.trim()).map(p => p.t.trim());
  const firma = t => ({ t, quien: nombre, fecha: ahora });
  const tareas = [...(r.tareas || [])], c = leer().modo && !r.mecanico ? { mecanico: nombre } : {};
  de('hecho').forEach(t => { const i = tareaDe(t, tareas); if (i >= 0) tareas[i] = { ...tareas[i], ok: true }; else tareas.push({ t, ok: true }); });
  de('tarea').forEach(t => tareas.push({ t, ok: false }));
  if (hay('hecho') || hay('tarea')) c.tareas = tareas;
  if (de('falta').length) c.faltan = juntar(...de('falta').map(firma));
  if (de('nota').length) c.anotado = juntar(...de('nota').map(firma));
  const otros = hay('arrancar') && !hay('terminar') ? pararOtros(r.id, nombre, ahora) : [];
  if (hay('terminar')) Object.assign(c, { tiempos: cerrarReloj(r, '', ahora) }, ['pendiente', 'en_proceso'].includes(r.status) ? { status: 'listo', listoEn: AHORA } : {});
  else if (hay('parar')) c.tiempos = cerrarReloj(r, nombre, ahora);
  else if (hay('arrancar')) Object.assign(c, conReloj(r, nombre, ahora));
  return { c, otros };
}

// Lo dictado entra todo junto.
export function guardarDictado(id, partes, nombre = quien()) {
  const { c, otros } = cambiosDictado(buscarEn('repairs', id), partes, nombre, agregar);
  return aplicar([...otros, { update: `repairs/${id}`, datos: { updatedBy: quien(), ...c } }]);
}

// Deja cargados el auto y su cliente, y devuelve lo que la orden copia de ellos.
// Si un intento anterior falló a mitad de camino, usa lo que ya se había guardado.
export async function asegurarAuto({ plate, vehiculo, auto, km, cliente, nuevo, interno = '', dependencia = '' }) {
  const nombre = nuevo?.name.trim(), phone = nuevo?.phone?.trim() || '';
  let c = cliente || leer().clients.find(x => nombre && x.name === nombre && (x.phone || '') === phone);
  if (!c) c = { ...nuevo, name: nombre, phone, id: await guardarCliente({ ...nuevo, name: nombre, phone }) };
  const v = vehiculo || leer().vehicles.find(x => normalizarPatente(plate) && normalizarPatente(x.plate) === normalizarPatente(plate));
  const datos = { ...(auto || {}), km, interno, dependencia }, sinDueno = !leer().clients.some(x => x.id === v?.clientId);
  let vehicleId = v?.id;
  if (v) {
    const cambios = Object.fromEntries(Object.entries({ ...datos, ...(sinDueno ? { clientId: c.id, clientName: c.name } : {}) }).filter(([k, x]) => x && x !== v[k]));
    if (Object.keys(cambios).length) await guardarVehiculo({ id: v.id, ...cambios });
  } else vehicleId = await guardarVehiculo({ ...datos, plate: formatearPatente(plate), clientId: c.id, clientName: c.name });
  return { plate: formatearPatente(plate), vehicle: descripcionVehiculo({ ...v, ...auto }), vehicleId, km, interno: interno || v?.interno || '', dependencia: dependencia || v?.dependencia || '', clientId: c.id, clientName: c.name, clientPhone: c.phone || '' };
}

// Lo que se contó de un auto: se suma a su orden abierta (id) o abre una nueva, todo de una vez.
export async function anotarAuto({ id, datos, partes, estado, mecanico }) {
  const nombre = quien(), r = id ? buscarEn('repairs', id) : { status: 'pendiente', tareas: [], tiempos: [], ...(mecanico ? { mecanico } : {}) };
  const { c, otros } = cambiosDictado(r, partes, nombre, id ? agregar : (...x) => x);
  // Queda acá: si ya se le hizo algo, está en curso. Lo que estaba listo vuelve a estarlo.
  const status = estado !== 'pendiente' ? estado : c.status === 'en_proceso' || r.status !== 'pendiente' || partes.some(p => p.tipo === 'hecho') ? 'en_proceso' : 'pendiente';
  let nueva = id;
  if (id) {
    const { listoEn: _l, ...cambios } = { ...datos, ...c, status };
    await aplicar([...otros, ...opsOrden(id, cambios), ...(status === 'entregado' && r.partsUsed?.length ? [{ update: `repairs/${id}`, datos: { partsUsed: conCompra(r.partsUsed) } }] : [])]);
  } else {
    const { anotado: _a, ...resto } = c;
    const description = partes.filter(p => ['hecho', 'tarea', 'nota'].includes(p.tipo) && p.t.trim()).map(p => p.t.trim()).join('\n');
    nueva = await crearOrden({ ...datos, ...(mecanico ? { mecanico } : {}), ...resto, description, status, ...(status === 'listo' || status === 'entregado' ? { tiempos: [] } : {}) }, () => otros);
  }
  const hecha = buscarEn('repairs', nueva);
  if (status === 'entregado' && hecha?.vehicleId && esService(hecha)) await guardarVehiculo({ id: hecha.vehicleId, proximo: null, avisado: '' });
  return nueva;
}
// Se cambia solo ese renglón: si otro equipo sumó algo a la vez, no se pierde.
export function faltaResuelta(id, i) {
  const x = buscarEn('repairs', id).faltan[i], ruta = `repairs/${id}`;
  return aplicar([{ update: ruta, datos: { faltan: quitar(x), updatedBy: quien() } }, { update: ruta, datos: { faltan: agregar({ ...x, ok: true }) } }]);
}

// Un repuesto usado, leído con el escáner: entra en la orden y baja del stock.
export function usarRepuesto(id, p) {
  const l = buscarEn('repairs', id).partsUsed || [], i = l.findIndex(x => x.id === p.id);
  return actualizarOrden(id, { partsUsed: i >= 0 ? l.map((x, j) => (j === i ? { ...x, qty: (Number(x.qty) || 0) + 1 } : x)) : [...l, { id: p.id, name: p.name, qty: 1, cost: p.salePrice || p.cost || 0 }] });
}

// Se escaneó uno por error: sale de la orden y vuelve al stock.
export function quitarRepuesto(id, pid) {
  const l = buscarEn('repairs', id).partsUsed || [];
  return actualizarOrden(id, { partsUsed: l.map(x => (x.id === pid ? { ...x, qty: (Number(x.qty) || 0) - 1 } : x)).filter(x => x.id !== pid || x.qty > 0) });
}

// Solo costos y horas: no toca precios, stock ni cobros.
export const guardarCostos = (id, datos) => aplicar([{ update: `repairs/${id}`, datos: { ...datos, updatedBy: quien() } }]);

export async function entregar(id, recordar) {
  const { vehicleId, ...delAuto } = recordar || {};
  const r = buscarEn('repairs', id), ahora = new Date().toISOString();
  await aplicar([
    { update: `repairs/${id}`, datos: { status: 'entregado', entregadoEn: AHORA, updatedBy: quien(), ...(r.partsUsed?.length ? { partsUsed: conCompra(r.partsUsed) } : {}), ...((r.tiempos || []).some(t => !t.hasta) ? { tiempos: r.tiempos.map(t => (t.hasta ? t : { ...t, hasta: ahora })) } : {}) } },
    ...(vehicleId ? [{ update: `vehicles/${vehicleId}`, datos: delAuto }] : []),
  ]);
}

export async function borrarOrden(id) {
  const r = buscarEn('repairs', id);
  const b = r.budgetId && buscarEn('budgets', r.budgetId);
  await aplicar([
    { borrar: `repairs/${id}` },
    ...diferenciaStock(r.partsUsed, [], `Orden ${r.orderNumber || ''} borrada`),
    ...(b ? [{ update: `budgets/${b.id}`, datos: { estado: b.oc ? 'oc' : 'enviado', repairId: '', orderNumber: '' } }] : []),
  ]);
}

const conPresupuesto = (r, datos) => (r.budgetId && buscarEn('budgets', r.budgetId) ? [{ update: `budgets/${r.budgetId}`, datos }] : []);

export async function cobrar(id, { monto, retenciones, medio, fecha }) {
  const r = buscarEn('repairs', id);
  const pago = { amount: num(monto), retenciones: num(retenciones), medio, date: fecha === hoyISO() ? new Date().toISOString() : new Date(`${fecha}T12:00:00`).toISOString(), user: quien() };
  const nueva = { ...r, payments: [...(r.payments || []), pago] };
  const paymentStatus = estadoPago(nueva);
  await aplicar([
    { update: `repairs/${id}`, datos: { payments: agregar(pago), paymentStatus } },
    ...conPresupuesto(r, { estado: etapaSegunOrden({ ...nueva, paymentStatus }) }),
  ]);
}

export async function quitarCobro(id, i) {
  const r = buscarEn('repairs', id);
  const payments = r.payments.filter((_, j) => j !== i);
  const paymentStatus = estadoPago({ ...r, payments });
  await aplicar([
    { update: `repairs/${id}`, datos: { payments, paymentStatus } },
    ...conPresupuesto(r, { estado: etapaSegunOrden({ ...r, paymentStatus }) }),
  ]);
}

export async function facturar(id, factura) {
  const r = buscarEn('repairs', id);
  const f = factura || null;
  await aplicar([
    { update: `repairs/${id}`, datos: { factura: f || null, ...(r.facturaPendiente ? { facturaPendiente: null } : {}) } },
    ...conPresupuesto(r, { estado: etapaSegunOrden({ ...r, factura: f }), factura: f || null }),
  ]);
}

// ── Presupuestos ──
export async function crearPresupuesto(p) {
  const id = nuevoId('budgets');
  await aplicar(n => {
    const b = { partsUsed: [], laborCost: 0, empresaId: '1', showDetail: true, ...p };
    return [{ set: `budgets/${id}`, datos: { ...b, ...totales(b), estado: 'enviado', budgetNumber: String(n).padStart(4, '0'), date: hoyISO(), createdAt: AHORA, createdBy: quien() } }];
  }, 'budgetCounter');
  return id;
}

const opsPresupuesto = (id, cambios) => [{ update: `budgets/${id}`, datos: { ...cambios, ...totales({ ...buscarEn('budgets', id), ...cambios }), updatedBy: quien() } }];
export const actualizarPresupuesto = (id, cambios) => aplicar(opsPresupuesto(id, cambios));

// Lo que comparten una orden y su presupuesto se guarda junto: o cambian los dos, o ninguno.
export const guardarJuntos = ({ r, b }) => aplicar([...(r ? opsOrden(r.id, r.datos) : []), ...(b ? opsPresupuesto(b.id, b.datos) : [])]);

// El presupuesto de un auto que ya está en el taller sale de su orden, con todo puesto.
export async function presupuestarOrden(id, { description, ...precio }) {
  const nuevo = nuevoId('budgets');
  await aplicar(n => {
    const r = buscarEn('repairs', id), budgetNumber = String(n).padStart(4, '0'), b = {};
    ['plate', 'vehicle', 'km', 'clientId', 'clientName', 'clientPhone', 'vehicleId', 'interno', 'dependencia', 'trabajos', 'oc', 'factura'].forEach(k => { if (r[k]) b[k] = r[k]; });
    Object.assign(b, { empresaId: leer().config.tallerConfig?.empresas?.[0]?.id || '1', showDetail: true, notes: '', ...precio, description });
    return [
      ...opsOrden(id, { ...precio, budgetId: nuevo, budgetNumber }),
      { set: `budgets/${nuevo}`, datos: { ...b, ...totales(b), estado: etapaSegunOrden(r), repairId: id, orderNumber: r.orderNumber || '', deOrden: true, budgetNumber, date: hoyISO(), createdAt: AHORA, createdBy: quien() } },
    ];
  }, 'budgetCounter');
  return nuevo;
}

// La orden de compra vive en el presupuesto y, si ya se abrió, también en la orden de trabajo.
export async function guardarOC(id, oc) {
  const b = buscarEn('budgets', id);
  const r = b.repairId && buscarEn('repairs', b.repairId);
  const cambios = { oc, montoOC: oc.monto };
  if (r && pagadoDe(r) > 0) cambios.paymentStatus = estadoPago({ ...r, ...cambios });
  await aplicar([
    { update: `budgets/${id}`, datos: { oc, estado: r ? etapaSegunOrden({ ...r, ...cambios }) : 'oc', updatedBy: quien() } },
    ...(r ? [{ update: `repairs/${r.id}`, datos: cambios }] : []),
  ]);
}
export const anotarReclamo = ({ b, r, paso }) => aplicar([{ update: r ? `repairs/${r.id}` : `budgets/${b.id}`, datos: { reclamos: agregar({ paso, fecha: new Date().toISOString(), user: quien() }) } }]);
export const quitarOC = id => aplicar([{ update: `budgets/${id}`, datos: { oc: null, estado: 'enviado' } }]);

export function duplicarPresupuesto(b) {
  const copia = {};
  ['plate', 'vehicle', 'km', 'clientId', 'clientName', 'clientPhone', 'vehicleId', 'interno', 'dependencia', 'description', 'notes', 'partsUsed', 'extras', 'laborCost', 'precioFijo', 'empresaId', 'showDetail', 'diseno', 'trabajos'].forEach(k => { if (b[k] !== undefined) copia[k] = b[k]; });
  return crearPresupuesto(copia);
}

// ── Aprobación del cliente: ver api/presupuesto.js ──
// Al mandar uno nuevo, el link anterior deja de servir. Lo que ya aprobó queda guardado.
const anularLinks = id => leer().aprobaciones.filter(a => a.budgetId === id && !a.anulado && a.respuesta !== 'si').map(a => ({ update: `aprobaciones/${a.id}`, datos: { anulado: true } }));
export async function mandarAAprobar(b, datos) {
  const id = nuevaClave(), viejos = anularLinks(b.id);
  await aplicar([{ set: `aprobaciones/${id}`, datos: { budgetId: b.id, datos, total: JSON.parse(datos).total, respuesta: '', enviado: new Date().toISOString(), createdBy: quien() } }]);
  // Se abre una vez como lo haría el cliente: no se ofrece un link que no anda.
  const anda = demo || await fetch(`/api/presupuesto?t=${id}`, { signal: AbortSignal.timeout(20000) }).then(r => r.ok, () => false);
  if (!anda) { await aplicar([{ borrar: `aprobaciones/${id}` }]); throw new Error('No se pudo preparar el link. Revisá la señal y probá de nuevo.'); }
  if (viejos.length) await aplicar(viejos);
  return id;
}
export const respuestaVista = id => aplicar([{ update: `aprobaciones/${id}`, datos: { visto: true } }]);
export const borrarPresupuesto = id => aplicar([{ borrar: `budgets/${id}` }, ...leer().aprobaciones.filter(a => a.budgetId === id).map(a => ({ borrar: `aprobaciones/${a.id}` }))]);

export async function pasarATaller(b, status = 'pendiente') {
  const ok = ultimaDe(b, leer().aprobaciones);
  const extras = (b.extras || []).map(e => ({ name: e.desc, qty: Number(e.qty) || 1, cost: Number(e.price) || 0 }));
  const tareas = [...new Set((b.trabajos || []).flatMap(t => buscarEn('jobs', t)?.tareas || leer().jobs.find(j => j.base === t)?.tareas || baseDe(t)?.tareas || []))];
  return crearOrden({
    status, ...(b.trabajos?.length ? { trabajos: b.trabajos } : {}), ...(tareas.length ? { tareas: tareas.map(t => ({ t, ok: false })) } : {}),
    plate: b.plate || '', vehicle: b.vehicle || '', km: b.km || '', clientId: b.clientId || '', clientName: b.clientName || '', clientPhone: b.clientPhone || '',
    vehicleId: b.vehicleId || '', interno: b.interno || '', dependencia: b.dependencia || '', description: b.description || '', notes: b.notes || '',
    partsUsed: [...(b.partsUsed || []), ...extras], laborCost: Number(b.laborCost) || 0, precioFijo: Number(b.precioFijo) || 0,
    ...(ok?.respuesta === 'si' ? { aprobado: { nombre: ok.nombre, fecha: ok.fecha, total: ok.total } } : {}),
    budgetId: b.id, budgetNumber: b.budgetNumber || '', oc: b.oc || null, ...(b.oc?.monto ? { montoOC: b.oc.monto } : {}),
  }, (repairId, orderNumber) => [{ update: `budgets/${b.id}`, datos: { estado: 'trabajo', repairId, orderNumber } }, ...anularLinks(b.id)]);
}

// ── Clientes y vehículos ──
const guardarEn = tabla => async ({ id, ...datos }) => {
  const nuevo = id || nuevoId(tabla);
  await aplicar([id ? { update: `${tabla}/${id}`, datos } : { set: `${tabla}/${nuevo}`, datos: { ...datos, createdAt: AHORA, createdBy: quien() } }]);
  return nuevo;
};
// Las órdenes guardan una copia del nombre: si cambia en la ficha, cambia en todos lados.
export async function guardarCliente({ id, ...datos }) {
  if (!id) return guardarEn('clients')(datos);
  const viejo = buscarEn('clients', id);
  const copias = datos.name && datos.name !== viejo?.name
    ? ['repairs', 'budgets', 'vehicles'].flatMap(t => leer()[t].filter(x => x.clientId === id).map(x => ({ update: `${t}/${x.id}`, datos: { clientName: datos.name } }))) : [];
  await aplicar([{ update: `clients/${id}`, datos }, ...copias]);
  return id;
}
export const guardarVehiculo = guardarEn('vehicles');
export const marcarAvisados = ids => aplicar(ids.map(id => ({ update: `vehicles/${id}`, datos: { proximo: null, avisado: hoyISO() } })));
export const guardarProveedor = guardarEn('suppliers');
export const guardarCategoria = guardarEn('categories');
export const guardarGasto = guardarEn('expenses');
export const guardarTurno = guardarEn('appointments');
export const guardarArmado = guardarEn('jobs');
export const guardarDiagrama = guardarEn('diagramas');
export const guardarModelo = guardarEn('modelos');
export const borrar = (tabla, id) => aplicar([{ borrar: `${tabla}/${id}` }]);

// ── Repuestos ──
export async function guardarProducto({ id, ...p }) {
  const datos = { ...p };
  ['minStock', 'cost', 'salePrice', 'quantity'].forEach(k => { if (k in datos) datos[k] = num(datos[k]); });
  // La cantidad de un repuesto existente solo cambia con movimientos, para no pisar ventas.
  if (id) delete datos.quantity;
  return guardarEn('inventory')({ id, ...datos });
}
// Código propio para la etiqueta: corto, único y fácil de escribir a mano. No reemplaza al de fábrica.
export async function asegurarEtiquetas(ids) {
  const { inventory } = leer(), usados = new Set(inventory.map(p => p.etiqueta));
  const faltan = inventory.filter(p => ids.includes(p.id) && !p.etiqueta);
  if (!faltan.length) return;
  await aplicar(faltan.map(p => {
    let etiqueta;
    do etiqueta = `TM-${10000 + crypto.getRandomValues(new Uint32Array(1))[0] % 90000}`; while (usados.has(etiqueta));
    usados.add(etiqueta);
    return { update: `inventory/${p.id}`, datos: { etiqueta } };
  }));
}
// ── Lugares: muebles y estantes ──
const enTandas = async ops => { for (let i = 0; i < ops.length; i += 400) await aplicar(ops.slice(i, i + 400)); };
const opLugares = lugares => ({ set: 'config', datos: { lugares } });
// Le da código a los que todavía no tienen.
export async function asegurarLugares(nombres) {
  const { inventory, config } = leer(), hay = lugaresDe(inventory, config), usados = new Set(Object.keys(config.lugares || {})), nuevos = {};
  nombres.map(n => nombreLugar(n, hay)).filter(Boolean).forEach(n => {
    if (hay.find(l => mismoLugar(l.nombre, n))?.codigo || Object.values(nuevos).some(x => mismoLugar(x, n))) return;
    let codigo;
    do codigo = `LG-${10000 + crypto.getRandomValues(new Uint32Array(1))[0] % 90000}`; while (usados.has(codigo));
    usados.add(codigo); nuevos[codigo] = n;
  });
  if (Object.keys(nuevos).length) await aplicar([opLugares(nuevos)]);
}
export const moverALugar = (ids, location) => enTandas(ids.map(id => ({ update: `inventory/${id}`, datos: { location } })));
// Las etiquetas ya pegadas siguen sirviendo. Si el nombre nuevo ya existe, los dos lugares quedan juntos.
export async function renombrarLugar(viejo, nuevo) {
  const { inventory, config } = leer(), final = nuevo && nombreLugar(nuevo, lugaresDe(inventory, config).filter(l => !mismoLugar(l.nombre, viejo)));
  const codigos = Object.entries(config.lugares || {}).filter(([, n]) => mismoLugar(n, viejo));
  await enTandas([...(codigos.length ? [opLugares(Object.fromEntries(codigos.map(([c]) => [c, final])))] : []),
    ...inventory.filter(p => p.location && mismoLugar(p.location, viejo)).map(p => ({ update: `inventory/${p.id}`, datos: { location: final } }))]);
  return final;
}
export const borrarLugar = nombre => renombrarLugar(nombre, '').then(() => true);
// Cambia muchos precios y devuelve cómo estaban, para poder deshacer. La base acepta hasta 500 cambios por vez.
export async function cambiarPrecios(cambios) {
  const campos = ['cost', 'salePrice', 'laborCost', 'codigoLista', 'supplier'];
  const antes = cambios.map(c => ({ tabla: c.tabla || 'inventory', id: c.id, ...Object.fromEntries(campos.filter(k => c[k] !== undefined).map(k => [k, buscarEn(c.tabla || 'inventory', c.id)?.[k] ?? (['codigoLista', 'supplier'].includes(k) ? '' : 0)])) }));
  const ops = cambios.map(c => ({ update: `${c.tabla || 'inventory'}/${c.id}`, datos: Object.fromEntries(campos.filter(k => c[k] !== undefined).map(k => [k, c[k]])) }));
  for (let i = 0; i < ops.length; i += 400) await aplicar(ops.slice(i, i + 400));
  return antes;
}
export const ajustarStock = (id, delta, motivo) => aplicar(moverStock(id, delta, motivo));
export const ajustarVarios = (cambios, motivo) => aplicar(cambios.flatMap(c => moverStock(c.id, c.delta, motivo)));

// ── Compras: suman stock, actualizan el costo y quedan como deuda o pago ──
function entrada(items, motivo, supplier = '') {
  const ops = [], final = items.map(it => {
    const qty = num(it.qty), cost = num(it.cost), salePrice = num(it.salePrice);
    if (it.id) {
      const extra = { ...(cost ? { cost, ...(supplier ? { supplier } : {}) } : {}), ...(salePrice ? { salePrice } : {}), ...(it.location ? { location: it.location } : {}), ...(it.barcode ? { barcode: it.barcode } : {}) };
      ops.push(...moverStock(it.id, qty, motivo, extra)); return { id: it.id, name: it.name, qty, cost };
    }
    const pid = nuevoId('inventory');
    ops.push({ set: `inventory/${pid}`, datos: { name: it.name, barcode: it.barcode || '', sku: it.barcode || '', location: it.location || '', categoryId: '', supplier, quantity: qty, minStock: 1, cost, salePrice, createdAt: AHORA, createdBy: quien() } });
    return { id: pid, name: it.name, qty, cost };
  });
  return { ops, final };
}
// Llegó mercadería y todavía no está la factura: suma al stock y nada más.
export async function recibir(items) {
  const { ops, final } = entrada(items, 'Llegó mercadería');
  await aplicar(ops);
  return final;
}
export async function crearCompra({ items, ...c }) {
  const id = nuevoId('purchases');
  const { ops, final } = entrada(items, `Compra a ${c.proveedor}`, c.proveedor);
  if (c.proveedor && !leer().suppliers.some(s => s.name.toLowerCase() === c.proveedor.toLowerCase())) {
    ops.push({ set: `suppliers/${nuevoId('suppliers')}`, datos: { name: c.proveedor, phone: '', cuit: '', createdAt: AHORA } });
  }
  ops.push({ set: `purchases/${id}`, datos: { ...c, items: final, total: num(c.total), iva: num(c.iva), createdAt: AHORA, createdBy: quien(), ...(c.pagada ? { pagadaEn: c.fecha } : {}) } });
  await aplicar(ops);
  return id;
}
export const pagarCompra = (id, medio) => aplicar([{ update: `purchases/${id}`, datos: { pagada: true, pagadaEn: hoyISO(), medio } }]);
export async function borrarCompra(id) {
  const c = buscarEn('purchases', id);
  await aplicar([{ borrar: `purchases/${id}` }, ...c.items.flatMap(it => moverStock(it.id, -it.qty, `Compra a ${c.proveedor} borrada`))]);
}

// ── Fotos ──
export const guardarFoto = (repairId, data) => aplicar([{ set: `photos/${nuevoId('photos')}`, datos: { repairId, data, date: AHORA, user: quien() } }]);

// ── Ajustes ──
// El número se anota antes de pedirle la factura a ARCA. Ver api/factura.js
export const reservarFactura = (id, f) => aplicar([{ update: `repairs/${id}`, datos: { facturaPendiente: f } }]);
export const guardarPase = (modo, pase) => aplicar([{ set: 'config', datos: { arcaPase: { ...leer().config.arcaPase, [modo]: pase } } }]);
export const guardarTaller = tallerConfig => aplicar([{ set: 'config', datos: { tallerConfig } }]);
export async function guardarUsuario({ claveNueva, ...u }) {
  const lista = leer().config.tallerUsers || [];
  const viejo = lista.find(x => x.id === u.id);
  const nuevo = { ...viejo, ...u, id: u.id || String(Date.now()) };
  if (claveNueva) { nuevo.clave = await cifrarClave(claveNueva); delete nuevo.password; }
  await aplicar([{ set: 'config', datos: { tallerUsers: viejo ? lista.map(x => (x.id === u.id ? nuevo : x)) : [...lista, nuevo] } }]);
}
export const borrarUsuario = id => aplicar([{ set: 'config', datos: { tallerUsers: leer().config.tallerUsers.filter(x => x.id !== id) } }]);
