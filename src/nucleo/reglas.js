// Formato y reglas del negocio, sin React.

export const plata = n => {
  const v = Math.round(Number(n) || 0);
  return (v < 0 ? '−$ ' : '$ ') + Math.abs(v).toLocaleString('es-AR');
};

// Lee lo que escribe la gente: "12.500", "12500,50", "12500.5".
export const num = v => {
  if (typeof v === 'number') return v;
  let s = String(v ?? '').replace(/[^\d.,-]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/\.\d{3}(\.|$)/.test(s)) s = s.replace(/\./g, '');
  return Number(s) || 0;
};

export const plataCorta = n => {
  const v = Number(n) || 0;
  if (Math.abs(v) >= 1_000_000) return '$ ' + (v / 1_000_000).toLocaleString('es-AR', { maximumFractionDigits: 2 }) + ' M';
  return plata(v);
};

export const aFecha = v => {
  if (!v) return null;
  if (v instanceof Date) return v;
  if (typeof v.toDate === 'function') return v.toDate();
  if (typeof v === 'object' && 'seconds' in v) return new Date(v.seconds * 1000);
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v}T12:00:00` : v);
  return isNaN(d) ? null : d;
};

export const fechaLarga = v => {
  const d = aFecha(v);
  if (!d) return '';
  const s = d.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
};

export const fechaCorta = v => {
  const d = aFecha(v);
  return d ? `${d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short' })}${d.getFullYear() === new Date().getFullYear() ? '' : ` ${d.getFullYear()}`}` : '';
};

export const hace = v => {
  const d = aFecha(v);
  if (!d) return '';
  const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  const dia = new Date(d); dia.setHours(0, 0, 0, 0);
  const dias = Math.round((hoy - dia) / 86400000);
  if (dias <= 0) return 'hoy';
  if (dias === 1) return 'ayer';
  if (dias < 7) return `hace ${dias} días`;
  return `el ${fechaCorta(d)}`;
};

export const diasDesde = v => {
  const d = aFecha(v);
  return d ? Math.max(0, Math.floor((Date.now() - d.getTime()) / 86400000)) : 0;
};

// Día local (no UTC: a la noche en Argentina ya sería mañana).
export const diaISO = v => {
  const d = aFecha(v);
  return d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : '';
};
export const hoyISO = () => diaISO(new Date());
export const mesDe = v => diaISO(v).slice(0, 7);
export const nombreMes = m => {
  const s = new Date(`${m}-15T12:00:00`).toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });
  return s.charAt(0).toUpperCase() + s.slice(1);
};
export const moverMes = (m, n) => {
  const d = new Date(`${m}-15T12:00:00`); d.setMonth(d.getMonth() + n);
  return mesDe(d);
};

export const ESTADOS = [
  { id: 'pendiente', titulo: 'Por empezar', paso: 'Recibido', accion: 'Empezar' },
  { id: 'en_proceso', titulo: 'En curso', paso: 'En curso', accion: 'Marcar listo' },
  { id: 'listo', titulo: 'Listos', paso: 'Listo', accion: 'Entregar' },
  { id: 'entregado', titulo: 'Entregados', paso: 'Entregado' },
];
export const estadoDe = r => ESTADOS.find(e => e.id === r.status) || ESTADOS[0];
export const proximoEstado = r => ESTADOS[ESTADOS.indexOf(estadoDe(r)) + 1];

export const ETAPAS = [
  { id: 'enviado', titulo: 'Enviado' },
  { id: 'oc', titulo: 'Orden de compra' },
  { id: 'trabajo', titulo: 'En taller' },
  { id: 'facturado', titulo: 'Facturado' },
  { id: 'cobrado', titulo: 'Cobrado' },
];

export const COMPROBANTES = ['Factura A', 'Factura B', 'Factura C', 'Ticket', 'Sin comprobante'];
export const IVA = 21;
// Parte de IVA contenida en un importe final.
export const ivaDe = total => (Number(total) || 0) * IVA / (100 + IVA);

export const normalizarPatente = p => (p || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

export const formatearPatente = p => {
  const s = normalizarPatente(p);
  if (/^[A-Z]{2}\d{3}[A-Z]{2}$/.test(s)) return `${s.slice(0, 2)} ${s.slice(2, 5)} ${s.slice(5)}`;
  if (/^[A-Z]{3}\d{3}$/.test(s)) return `${s.slice(0, 3)} ${s.slice(3)}`;
  if (/^[A-Z]\d{3}[A-Z]{3}$/.test(s)) return `${s.slice(0, 1)} ${s.slice(1, 4)} ${s.slice(4)}`;
  return (p || '').toUpperCase().trim();
};

export const esPatenteVieja = p => /^[A-Z]{3}\d{3}$/.test(normalizarPatente(p));

export const totalItems = items => (items || []).reduce((s, it) => s + (Number(it.cost) || 0) * (Number(it.qty) || 0), 0);

// Los presupuestos viejos pueden tener "extras" con precio y cantidad.
export const totalExtras = r => (r.extras || []).reduce((s, e) => s + (Number(e.price) || 0) * (Number(e.qty) || 1), 0);

// Todo lo que lleva un trabajo, en una sola lista.
export const renglonesDe = r => [...(r.partsUsed || []), ...(r.extras || []).map(e => ({ name: e.desc, qty: Number(e.qty) || 1, cost: num(e.price) }))];

// Un solo precio por todo: manda sobre la suma. Los renglones quedan, sin importe.
export const precioFijoDe = r => Math.max(0, Number(r.precioFijo) || 0);
export const totalDe = r => precioFijoDe(r) || totalItems(r.partsUsed) + (Number(r.laborCost) || 0) + totalExtras(r);
// Con un solo precio, la mano de obra es lo que queda después de los repuestos.
export const manoDe = r => (precioFijoDe(r) ? Math.max(0, precioFijoDe(r) - totalItems(r.partsUsed) - totalExtras(r)) : Number(r.laborCost) || 0);
export const llevaMano = r => precioFijoDe(r) > 0 || Number(r.laborCost) > 0;

export const pagadoDe = r => (r.payments || []).reduce((s, p) => s + (Number(p.amount) || 0) + (Number(p.retenciones) || 0), 0);

// Con orden de compra se cobra el monto de la OC; si no, el total del trabajo.
export const totalACobrar = r => Number(r.montoOC) || Number(r.totalCost) || totalDe(r);

// La app anterior permitía marcar "pagado" sin cargar el monto: eso cuenta como cobrado.
// Los trabajos traídos del programa viejo (historico) son solo historial: nunca se sabe si se cobraron.
export const saldoDe = r => (r.historico || r.paymentStatus === 'pagado' ? 0 : Math.max(0, totalACobrar(r) - pagadoDe(r)));

export const estadoCobro = r => {
  if (r.historico) return { tipo: 'nada', texto: 'Trabajo anterior' };
  const total = totalACobrar(r);
  const pagado = pagadoDe(r);
  if (!total) return { tipo: 'nada', texto: 'Sin precio' };
  if (pagado >= total || r.paymentStatus === 'pagado') return { tipo: 'pago', texto: 'Pagado' };
  if (pagado > 0) return { tipo: 'sena', texto: `Pagó ${plata(pagado)} de ${plata(total)}` };
  return { tipo: 'debe', texto: `Debe ${plata(total)}` };
};

export const esOrganismo = cliente => cliente?.tipo === 'organismo' || /municip/i.test(cliente?.name || '');

export const descripcionVehiculo = v => [v?.make, v?.model, v?.year].filter(Boolean).join(' ');

export const telefonoWhatsApp = tel => {
  let t = (tel || '').replace(/\D/g, '');
  if (!t) return '';
  if (t.startsWith('0')) t = t.slice(1);
  if (!t.startsWith('54')) t = '549' + t;
  return t;
};

// Sin distinguir tildes, mayúsculas ni espacios: "lampara" encuentra "Lámpara".
const llano = t => String(t ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\s]/g, '');
export const buscar = (texto, ...campos) => {
  const q = llano(texto);
  return !q || campos.some(c => llano(c).includes(q));
};

// Stock en el mínimo o por debajo.
export const bajo = p => (Number(p.quantity) || 0) <= (Number(p.minStock) || 0);

export const deudaDe = (cliente, repairs) => repairs
  .filter(r => r.clientId === cliente.id || (!r.clientId && r.clientName && r.clientName === cliente.name))
  .reduce((s, r) => s + saldoDe(r), 0);

export const etapaDe = b => b.estado || 'enviado';

// Las órdenes viejas no guardan si el cliente es un organismo: se deduce del nombre.
export const ordenDeOrganismo = (r, clientes) => esOrganismo(clientes.find(c => c.id === r.clientId) || { name: r.clientName }) || !!r.oc;

export const faltaFacturar = (r, clientes) => !r.historico && !r.factura && ['listo', 'entregado'].includes(r.status) && ordenDeOrganismo(r, clientes) && totalACobrar(r) > 0;

export const detalleFactura = r => `Reparación de vehículo ${r.vehicle || ''}${r.plate ? `, dominio ${formatearPatente(r.plate)}` : ''}${r.interno ? `, interno ${r.interno}` : ''}${r.oc?.numero ? `, según Orden de Compra N.º ${r.oc.numero}` : Number(r.budgetNumber) ? `, según Presupuesto N.º ${Number(r.budgetNumber)}` : ''}`.replace(/\s+/g, ' ');

export const numeroOrden = r => (r?.orderNumber || '').replace('ORD-', '').replace(/^0+(?=\d)/, '');

// Todo lo que entró y salió de la caja, en una sola lista.
export function movimientos({ repairs, expenses, purchases }) {
  const m = [];
  repairs.forEach(r => (r.payments || []).forEach((p, i) => m.push({
    id: `${r.id}-${i}`, tipo: 'cobro', fecha: aFecha(p.date), monto: Number(p.amount) || 0, retenciones: Number(p.retenciones) || 0,
    titulo: r.clientName || 'Sin cliente', detalle: [r.vehicle, formatearPatente(r.plate)].filter(Boolean).join(', '), medio: p.medio, ruta: ['orden', r.id] })));
  expenses.forEach(g => m.push({ id: g.id, tipo: 'gasto', fecha: aFecha(g.fecha), monto: -(Number(g.monto) || 0), titulo: g.detalle || g.rubro, detalle: g.rubro, medio: g.medio, gasto: g }));
  purchases.filter(c => c.pagada).forEach(c => m.push({ id: c.id, tipo: 'compra', fecha: aFecha(c.pagadaEn || c.fecha), monto: -(Number(c.total) || 0), titulo: c.proveedor || 'Compra', detalle: 'Compra de repuestos', medio: c.medio, ruta: ['compra', c.id] }));
  return m.filter(x => x.fecha).sort((a, b) => b.fecha - a.fecha);
}

export const esAdmin = sesion => sesion?.role === 'admin';

export const mensajeWhatsApp = (tel, texto) => `https://wa.me/${telefonoWhatsApp(tel)}?text=${encodeURIComponent(texto)}`;

// Sin ceros adelante: el mismo código puede venir como UPC (12 cifras) o EAN (13).
const mismoCodigo = x => String(x).trim().replace(/^0+(?=\d{6})/, '');
// Muchas cajas traen un QR que solo lleva a la página del fabricante: no dice qué repuesto es.
export const esPagina = c => /^https?:\/\//i.test(String(c).trim());
// La etiqueta propia se puede escribir con o sin guion.
const mismaEtiqueta = x => String(x).toUpperCase().replace(/[^A-Z0-9]/g, '');
export const codigoDe = (inventory, c) => {
  if (!String(c).trim()) return undefined;
  const propio = inventory.find(p => p.etiqueta && mismaEtiqueta(p.etiqueta) === mismaEtiqueta(c));
  if (propio) return propio;
  const son = inventory.filter(p => [p.barcode, p.sku, p.id].some(x => x && mismoCodigo(x) === mismoCodigo(c)));
  return esPagina(c) && son.length > 1 ? undefined : son[0];
};

export const itemsLimpios = items => items.filter(it => it.name?.trim()).map(it => ({ ...(it.id ? { id: it.id } : {}), ...(it.barcode ? { barcode: it.barcode } : {}), ...(num(it.salePrice) ? { salePrice: num(it.salePrice) } : {}), ...(it.location ? { location: it.location } : {}), ...(num(it.compra) ? { compra: num(it.compra) } : {}), name: it.name.trim(), qty: num(it.qty) || 1, cost: num(it.cost) }));

// Suma renglones a una lista: si el repuesto ya está, sube la cantidad.
export const juntar = (lista, nuevos) => nuevos.reduce((l, n) => {
  const i = n.id ? l.findIndex(x => x.id === n.id) : -1;
  return i >= 0 ? l.map((x, j) => (j === i ? { ...x, qty: num(x.qty) + num(n.qty) } : x)) : [...l, n];
}, lista);
