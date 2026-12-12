// Helpers de formato y reglas del negocio, sin React.

export const plata = n => '$ ' + Math.round(Number(n) || 0).toLocaleString('es-AR');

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
  const d = new Date(v);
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
  return d ? d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short' }) : '';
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

export const hoyISO = () => new Date().toISOString().slice(0, 10);

// Estados guardados por la app anterior, con nombres nuevos.
export const ESTADOS = [
  { id: 'pendiente', titulo: 'Por empezar', paso: 'Recibido', color: 'var(--gris-estado)' },
  { id: 'en_proceso', titulo: 'En curso', paso: 'En curso', color: 'var(--azul)' },
  { id: 'listo', titulo: 'Listos para retirar', paso: 'Listo para retirar', color: 'var(--verde)' },
  { id: 'entregado', titulo: 'Entregados', paso: 'Entregado', color: 'var(--llave)' },
];

// Circuito de presupuestos (sobre todo con la municipalidad).
export const ETAPAS_PRESU = [
  { id: 'enviado', titulo: 'Presupuesto enviado', corto: 'Espera orden de compra' },
  { id: 'oc', titulo: 'Orden de compra', corto: 'Con orden de compra' },
  { id: 'trabajo', titulo: 'Trabajo', corto: 'En el taller' },
  { id: 'facturado', titulo: 'Factura', corto: 'Facturado sin cobrar' },
  { id: 'cobrado', titulo: 'Cobro', corto: 'Cobrado' },
];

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
const totalExtras = r => (r.extras || []).reduce((s, e) => s + (Number(e.price) || 0) * (Number(e.qty) || 1), 0);

export const totalDe = r => totalItems(r.partsUsed) + (Number(r.laborCost) || 0) + totalExtras(r);

export const pagadoDe = r => (r.payments || []).reduce((s, p) => s + (Number(p.amount) || 0) + (Number(p.retenciones) || 0), 0);

// Con orden de compra se cobra el monto de la OC; si no, el total del trabajo.
export const totalACobrar = r => Number(r.montoOC) || Number(r.totalCost) || totalDe(r);

// La app anterior permitía marcar "pagado" sin cargar el monto: eso cuenta como cobrado.
export const saldoDe = r => (r.paymentStatus === 'pagado' ? 0 : Math.max(0, totalACobrar(r) - pagadoDe(r)));

export const estadoCobro = r => {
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

export const buscar = (texto, ...campos) => {
  const q = (texto || '').toLowerCase().replace(/\s/g, '');
  if (!q) return true;
  return campos.some(c => (c || '').toString().toLowerCase().replace(/\s/g, '').includes(q));
};

// Stock en el mínimo o por debajo.
export const bajo = p => (Number(p.quantity) || 0) <= (Number(p.minStock) || 0);

export const deudaDe = (cliente, repairs) => repairs
  .filter(r => r.clientId === cliente.id || (!r.clientId && r.clientName && r.clientName === cliente.name))
  .reduce((s, r) => s + saldoDe(r), 0);

export const etapaDe = b => b.estado || 'enviado';

export const textoEstado = b => {
  const e = etapaDe(b);
  if (e === 'enviado') return `Enviado ${hace(b.createdAt || b.date)}, espera orden de compra`;
  if (e === 'oc') return `Orden de compra ${b.oc?.numero || ''}, para pasar a trabajo`;
  if (e === 'trabajo') return `En el taller, orden ${(b.orderNumber || '').replace('ORD-', '')}`;
  if (e === 'facturado') return `${b.factura?.tipo || 'Factura'} ${b.factura?.numero || ''}, falta cobrar`;
  return 'Cobrado';
};
