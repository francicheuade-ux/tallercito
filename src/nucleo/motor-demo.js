// Datos inventados, solo en desarrollo (?demo): sirve para probar sin tocar los datos reales.
import { TABLAS, leer, poner } from './almacen';

let n = 0;
export const nuevoId = () => `demo${++n}`;
const dias = d => new Date(Date.now() - d * 864e5);
const iso = d => dias(d).toISOString();

const base = {
  config: { tallerConfig: { nombre: 'Taller Demo', mecanicos: [{ nombre: 'Demo', comision: 30 }, { nombre: 'Pablo', comision: 40 }], empresas: [{ id: '1', nombre: 'Taller Demo', cuit: '20-00000000-0', direccion: 'Calle 1', telefono: '000', email: 'demo@demo' }] },
    tallerUsers: [{ id: '1', name: 'Demo', username: 'demo', password: 'demo', role: 'admin' }], orderCounter: 8, budgetCounter: 3 },
  clients: [
    { id: 'c1', name: 'Municipalidad de Prueba', phone: '3329000001', tipo: 'organismo' },
    { id: 'c2', name: 'Laura Pérez', phone: '3329000002', tipo: 'particular' },
    { id: 'c3', name: 'Diego Sosa', phone: '', tipo: 'particular' }],
  vehicles: [
    { id: 'v1', make: 'Ford', model: 'Ranger', year: '2020', plate: 'AE 512 KD', clientId: 'c1', clientName: 'Municipalidad de Prueba', interno: '34', dependencia: 'Obras Públicas', km: '82000' },
    { id: 'v2', make: 'Fiat', model: 'Cronos', year: '2022', plate: 'AF 100 BC', clientId: 'c2', clientName: 'Laura Pérez', km: '41000' },
    { id: 'v3', make: 'Renault', model: 'Kangoo', year: '2012', plate: 'LKJ 345', clientId: 'c3', clientName: 'Diego Sosa', km: '190000', proximo: { fecha: iso(-5).slice(0, 10), que: 'Cambio de aceite' } },
    { id: 'v4', make: 'Toyota', model: 'Hilux', year: '2022', plate: 'AF 222 BB', clientId: 'c1', clientName: 'Municipalidad de Prueba', interno: '12' },
    { id: 'v5', make: 'Volkswagen', model: 'Amarok', year: '2018', plate: 'AC 333 CC', clientId: 'c1', clientName: 'Municipalidad de Prueba', interno: '7' },
    { id: 'v6', make: 'Peugeot', model: '208', year: '2019', plate: 'AD 444 DD', clientId: 'c2', clientName: 'Laura Pérez' }],
  inventory: [
    { id: 'p1', name: 'Filtro de aceite', barcode: '7790520985125', quantity: 4, minStock: 2, cost: 6000, salePrice: 9500, location: 'E3', supplier: 'Repuestos Norte', categoryId: 'k1' },
    { id: 'p2', name: 'Pastillas de freno Ranger', barcode: '40123455', quantity: 1, minStock: 1, cost: 38000, salePrice: 55000, location: 'Estante 3', supplier: 'Frenos SA', categoryId: 'k2' },
    { id: 'p3', name: 'Lámpara H7', barcode: '', quantity: 9, minStock: 3, cost: 2500, salePrice: 4500, location: 'Mueble amarillo E3', categoryId: 'k1' }],
  categories: [{ id: 'k1', name: 'Filtros y luces' }, { id: 'k2', name: 'Frenos' }],
  repairs: [
    ...[['v4', 'Toyota Hilux 2022', 'c1', 'Municipalidad de Prueba', 'Cambio de aceite, filtro de aceite y filtro de aire', '129222', 200, 670000], ['v4', 'Toyota Hilux 2022', 'c1', 'Municipalidad de Prueba', 'Cambio de lámpara', '139800', 30, 12000], ['v5', 'Volkswagen Amarok 2018', 'c1', 'Municipalidad de Prueba', 'Service', '', 380, 0], ['v6', 'Peugeot 208 2019', 'c2', 'Laura Pérez', 'Service', '60000', 370, 80000]]
      .map(([vehicleId, vehicle, clientId, clientName, description, km, d, laborCost], i) => ({ id: `s${i}`, orderNumber: `ORD-1${i}`, vehicleId, vehicle, plate: '', clientId, clientName, description, km, status: 'entregado', partsUsed: [], laborCost, totalCost: laborCost, payments: [], paymentStatus: 'pagado', date: iso(d) })),
    { id: 'r1', orderNumber: 'ORD-0005', plate: 'AE 512 KD', vehicle: 'Ford Ranger 2020', interno: '34', clientId: 'c1', clientName: 'Municipalidad de Prueba', vehicleId: 'v1', description: 'Cambio de pastillas y rectificado de discos', status: 'listo', partsUsed: [{ id: 'p2', name: 'Pastillas de freno Ranger', qty: 1, cost: 55000 }], laborCost: 70000, totalCost: 125000, montoOC: 125000, oc: { numero: '1482', fecha: '2026-12-01', monto: 125000 }, payments: [], paymentStatus: 'debe', date: iso(9) },
    { id: 'r2', orderNumber: 'ORD-0006', plate: 'AF 100 BC', vehicle: 'Fiat Cronos 2022', clientId: 'c2', clientName: 'Laura Pérez', vehicleId: 'v2', description: 'Service completo', status: 'en_proceso', partsUsed: [{ id: 'p1', name: 'Filtro de aceite', qty: 1, cost: 9500 }], laborCost: 40000, totalCost: 49500, payments: [{ amount: 20000, retenciones: 0, medio: 'Efectivo', date: iso(1) }], paymentStatus: 'señado', date: iso(2) },
    { id: 'r3', orderNumber: 'ORD-0007', plate: 'LKJ 345', vehicle: 'Renault Kangoo 2012', clientId: 'c3', clientName: 'Diego Sosa', vehicleId: 'v3', description: 'Hace ruido adelante al doblar', status: 'pendiente', partsUsed: [], laborCost: 0, totalCost: 0, payments: [], paymentStatus: 'debe', date: iso(0) },
    { id: 'r4', orderNumber: 'ORD-0002', plate: 'LKJ 345', vehicle: 'Renault Kangoo 2012', clientId: 'c3', clientName: 'Diego Sosa', description: 'Cambio de batería', status: 'entregado', partsUsed: [], laborCost: 90000, totalCost: 90000, payments: [], paymentStatus: 'debe', date: iso(48), fallas: [{ codigo: 'P0562', solucion: 'Batería agotada' }], vehicleId: 'v3' },
    { id: 'r5', orderNumber: 'ORD-0003', plate: 'AE 512 KD', vehicle: 'Ford Ranger 2020', interno: '34', dependencia: 'Obras Públicas', clientId: 'c1', clientName: 'Municipalidad de Prueba', vehicleId: 'v1', description: 'Cambio de embrague', km: '82500', status: 'entregado', partsUsed: [], laborCost: 640000, totalCost: 640000, montoOC: 640000, oc: { numero: '1450', fecha: iso(70).slice(0, 10), monto: 640000 }, budgetId: 'b3', factura: { tipo: 'Factura B', numero: '0001-00000123', fecha: iso(42).slice(0, 10), monto: 640000 }, payments: [], paymentStatus: 'debe', date: iso(60) },
    { id: 'r6', orderNumber: 'ORD-0001', plate: 'AE 512 KD', vehicle: 'Ford Ranger 2020', dependencia: 'Obras Públicas', clientId: 'c1', clientName: 'Municipalidad de Prueba', description: 'Service y cambio de bujías', km: '72000', status: 'entregado', partsUsed: [], laborCost: 90000, totalCost: 90000, oc: { numero: '1390', fecha: iso(120).slice(0, 10), monto: 90000 }, montoOC: 90000, factura: { tipo: 'Factura B', numero: '0001-00000101', fecha: iso(100).slice(0, 10), monto: 90000 }, payments: [{ amount: 90000, retenciones: 0, medio: 'Transferencia', date: iso(55) }], paymentStatus: 'pagado', date: iso(110) }],
  budgets: [
    { id: 'b3', budgetNumber: '0001', plate: 'AE 512 KD', vehicle: 'Ford Ranger 2020', clientId: 'c1', clientName: 'Municipalidad de Prueba', interno: '34', dependencia: 'Obras Públicas', description: 'Cambio de embrague completo con rectificado de volante', estado: 'facturado', repairId: 'r5', oc: { numero: '1450', fecha: iso(70).slice(0, 10), monto: 640000 }, partsUsed: [], extras: [{ desc: 'Kit de embrague', qty: 1, price: 410000 }], laborCost: 230000, totalCost: 640000, empresaId: '1', date: iso(75).slice(0, 10), createdAt: iso(75) },
    { id: 'b4', budgetNumber: '0004', plate: 'AE 512 KD', vehicle: 'Ford Ranger 2020', clientId: 'c1', clientName: 'Municipalidad de Prueba', dependencia: 'Salud', description: 'Tren delantero', estado: 'enviado', partsUsed: [], laborCost: 310000, totalCost: 310000, empresaId: '1', date: iso(18).slice(0, 10), createdAt: iso(18) },
    { id: 'b1', budgetNumber: '0002', plate: 'AE 512 KD', vehicle: 'Ford Ranger 2020', clientId: 'c1', clientName: 'Municipalidad de Prueba', vehicleId: 'v1', interno: '34', description: 'Reparación de alternador', estado: 'enviado', partsUsed: [], laborCost: 180000, totalCost: 180000, empresaId: '1', date: '2026-12-18', createdAt: iso(4) },
    { id: 'b2', budgetNumber: '0003', plate: 'AF 100 BC', vehicle: 'Fiat Cronos 2022', clientId: 'c2', clientName: 'Laura Pérez', description: 'Presupuesto viejo con extras', partsUsed: [], extras: [{ desc: 'Cable', qty: 1, price: '15000' }], laborCost: 0, totalCost: 0, date: '2026-12-10' }],
  expenses: [{ id: 'g1', fecha: iso(1).slice(0, 10), rubro: 'Servicios', detalle: 'Luz', monto: 32000, iva: 5554, comprobante: 'Factura A', medio: 'Transferencia' }],
  modelos: [{ id: 'm1', marca: 'Ford', modelo: 'Ranger', desde: '2012', hasta: '2022', lugares: { obd: { texto: 'Debajo del volante, a la izquierda' } }, ficha: { presionDel: '32 lb' } }],
  suppliers: [{ id: 's1', name: 'Repuestos Norte', phone: '3329000009', cuit: '' }],
  purchases: [], stock_history: [], photos: [],
  appointments: [
    { id: 't1', fecha: iso(0).slice(0, 10), hora: '09:30', plate: 'AF 100 BC', vehicle: 'Fiat Cronos 2022', clientId: 'c2', clientName: 'Laura Pérez', phone: '3329000002', motivo: 'Ruido en la rueda', mecanico: 'Demo', estado: 'agendado' },
    { id: 't2', fecha: iso(-1).slice(0, 10), hora: '11:00', plate: '', vehicle: 'Toyota Etios', clientName: 'Marta Ruiz', phone: '', motivo: 'Service', estado: 'agendado' }],
  jobs: [{ id: 'j1', name: 'Service básico', description: 'Cambio de aceite y filtro', partsUsed: [{ id: 'p1', name: 'Filtro de aceite', qty: 1, cost: 9000 }], laborCost: 35000 }],
};

export function conectar() {
  poner({ ...base, cargadas: Object.fromEntries([...TABLAS, 'config'].map(t => [t, true])), sesion: { id: '1', name: 'Demo', role: 'admin' } });
}

const resolver = (viejo, datos) => {
  const r = { ...viejo };
  Object.entries(datos).forEach(([k, v]) => {
    if (v === undefined) return;
    r[k] = v?.__op === 'ahora' ? new Date().toISOString() : v?.__op === 'sumar' ? (Number(r[k]) || 0) + v.n : v?.__op === 'agregar' ? [...(r[k] || []), ...v.v] : v?.__op === 'quitar' ? (r[k] || []).filter(x => !v.v.some(y => JSON.stringify(x) === JSON.stringify(y))) : v;
  });
  return r;
};

export async function aplicar(ops, contador) {
  const e = leer();
  const cambios = {};
  let num;
  if (contador) { num = (e.config[contador] || 0) + 1; ops = ops(num); cambios.config = { ...e.config, [contador]: num }; }
  ops.forEach(o => {
    const ruta = o.set || o.update || o.borrar;
    if (ruta === 'config') { const c = cambios.config || e.config; cambios.config = resolver(c, o.datos.lugares ? { ...o.datos, lugares: { ...c.lugares, ...o.datos.lugares } } : o.datos); return; }
    const [t, id] = ruta.split('/');
    const lista = cambios[t] || e[t] || [];
    const viejo = lista.find(x => x.id === id);
    if (o.update && !viejo) throw new Error(`No existe ${ruta}`);
    cambios[t] = o.borrar ? lista.filter(x => x.id !== id)
      : viejo ? lista.map(x => (x.id === id ? resolver(o.set ? { id } : x, o.datos) : x)) : [...lista, resolver({ id }, o.datos)];
  });
  poner(cambios);
  return num;
}
export const leerFotos = async id => (leer().photos || []).filter(f => f.repairId === id);
