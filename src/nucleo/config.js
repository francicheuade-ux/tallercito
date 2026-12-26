// Lo que cada taller puede cambiar desde Ajustes: condiciones del presupuesto, mensajes, listas y plazos.
// Acá están los valores de fábrica; en la base se guarda solo lo que se cambió.
import { leer } from './almacen';
import { aFecha } from './reglas';

const guardado = () => leer().config.tallerConfig || {};

export const PRESUPUESTO = { validez: '', pago: '', garantia: '', notas: '', pie: 'Precios con IVA incluido.', firma: 'Firma y sello', mano: 'Mano de obra', color: '#15181E' };
export const conPresupuesto = p => { const x = { ...PRESUPUESTO, ...p }; return { ...x, mano: x.mano || PRESUPUESTO.mano, color: /^#[0-9a-f]{6}$/i.test(x.color) ? x.color : PRESUPUESTO.color }; };
export const presupuestoCfg = () => conPresupuesto(guardado().presupuesto);
export function condiciones(b, c = presupuestoCfg()) {
  const dias = Math.round(Number(c.validez)) || 0, d = aFecha(b.date || b.createdAt) || new Date();
  const hasta = new Date(d); hasta.setDate(hasta.getDate() + dias);
  return [dias > 0 && `Válido hasta el ${hasta.toLocaleDateString('es-AR')}.`, c.pago && `Forma de pago: ${c.pago}`, c.garantia && `Garantía: ${c.garantia}`, c.notas].filter(Boolean);
}

export const LISTAS = {
  medios: { titulo: 'Formas de pago', de: ['Efectivo', 'Transferencia', 'Tarjeta', 'Cheque', 'Mercado Pago'] },
  rubros: { titulo: 'En qué se gasta', de: ['Alquiler', 'Sueldos', 'Servicios', 'Herramientas', 'Impuestos', 'Combustible', 'Insumos', 'Otros'] },
  frecuentes: { titulo: 'Motivos frecuentes al recibir un auto', de: ['Electricidad', 'Ruido', 'Pérdida', 'Diagnóstico'] },
  objetos: { titulo: 'Qué puede traer el auto', de: ['Auxilio', 'Crique', 'Llave de ruedas', 'Matafuego', 'Balizas', 'Estéreo', 'Cédula', 'Llave de repuesto'] },
  controles: { titulo: 'Puntos del control del auto', de: ['Frenos', 'Líquido de frenos', 'Aceite', 'Refrigerante', 'Pérdidas', 'Batería', 'Correas', 'Filtros', 'Neumáticos', 'Tren delantero', 'Amortiguadores', 'Luces', 'Escape', 'Limpiaparabrisas', 'Aire acondicionado'] },
};
export const lista = k => { const l = guardado().listas?.[k]; return l?.length ? l : LISTAS[k].de; };
// Un valor viejo que ya no está en la lista se sigue viendo donde se usó.
export const listaCon = (k, valor) => { const l = lista(k); return valor && !l.includes(valor) ? [...l, valor] : l; };
export const medioInicial = quiero => { const l = lista('medios'); return l.includes(quiero) ? quiero : l[0]; };

export const DIAS = {
  service: { titulo: 'Avisar un service', ayuda: 'Días antes de que le toque', de: 15 },
  esperando: { titulo: 'Reclamar la orden de compra', ayuda: 'Días sin respuesta', de: 15 },
  empezar: { titulo: 'Orden aprobada sin empezar', ayuda: 'Días desde la orden de compra', de: 3 },
  facturar: { titulo: 'Terminado sin facturar', ayuda: 'Días desde que se terminó', de: 1 },
  cobrar: { titulo: 'Factura sin cobrar', ayuda: 'Días desde la factura', de: 30 },
  silencio: { titulo: 'Volver a avisar', ayuda: 'Días después de reclamar', de: 7 },
  vence: { titulo: 'Vencimiento de la factura a un organismo', ayuda: 'Días desde la fecha', de: 30 },
};
export const dias = k => { const n = guardado().dias?.[k]; return Number.isFinite(n) ? n : DIAS[k]?.de ?? Infinity; };

export const ABAJO = [{ id: 'lugar', titulo: 'Lugar' }, { id: 'precio', titulo: 'Precio' }, { id: 'nada', titulo: 'Nada' }];
export const abajoCfg = () => guardado().etiquetaAbajo || 'lugar';

export const MENSAJES = {
  presupuesto: { titulo: 'Mandar un presupuesto', vars: ['taller', 'auto', 'patente', 'trabajo', 'total'], de: 'Hola, te paso el presupuesto de {taller}:\n{auto} ({patente})\n{trabajo}\nTotal: {total}' },
  aprobar: { titulo: 'Presupuesto para aprobar', vars: ['nombre', 'taller', 'auto', 'total', 'link'], fijo: 'link', de: 'Hola {nombre}, te paso el presupuesto de {taller} para tu {auto}: {total}.\nLo ves y lo aprobás acá:\n{link}' },
  listo: { titulo: 'Auto listo', vars: ['nombre', 'auto', 'patente', 'deuda'], de: 'Hola {nombre}, tu {auto} ({patente}) ya está listo para retirar. {deuda} ¡Te esperamos!' },
  turno: { titulo: 'Recordar un turno', vars: ['nombre', 'fecha', 'auto'], de: 'Hola {nombre}, te esperamos el {fecha} con tu {auto}. Si no podés venir, avisanos por acá.' },
  service: { titulo: 'Le toca el service', vars: ['nombre', 'auto', 'patente', 'service'], de: 'Hola {nombre}, a tu {auto} ({patente}) ya le toca {service}. ¿Querés que te demos un turno?' },
  services: { titulo: 'Service de varios autos', vars: ['nombre', 'lista'], fijo: 'lista', de: 'Hola {nombre}, a estos vehículos ya les toca el service:\n{lista}\n¿Coordinamos los turnos?' },
  control: { titulo: 'Control con arreglos para hacer', vars: ['nombre', 'auto', 'patente', 'detalle'], fijo: 'detalle', de: 'Hola {nombre}, revisamos {auto} ({patente}).\n\n{detalle}\n\n¿Querés que te pasemos presupuesto?' },
  controlBien: { titulo: 'Control sin problemas', vars: ['nombre', 'auto', 'patente'], de: 'Hola {nombre}, revisamos {auto} ({patente}) y está todo bien.' },
  informe: { titulo: 'Diagnóstico', vars: ['nombre', 'auto', 'patente', 'detalle'], fijo: 'detalle', de: 'Hola {nombre}, te paso el diagnóstico de {auto} ({patente}).\n\n{detalle}\n\nCualquier duda, escribinos.' },
  reclamoOC: { titulo: 'Reclamar la orden de compra', vars: ['numero', 'auto', 'total'], de: 'Hola, ¿cómo va? Les consulto por el presupuesto {numero} del {auto} por {total}. ¿Tienen novedades de la orden de compra? Gracias.' },
  reclamoPago: { titulo: 'Reclamar un pago', vars: ['factura', 'auto', 'orden', 'total'], de: 'Hola, ¿cómo va? Les consulto por el pago de la {factura} del {auto}, {orden}, por {total}. ¿Tienen fecha estimada? Gracias.' },
  pedido: { titulo: 'Pedir repuestos', vars: ['proveedor', 'lista'], fijo: 'lista', de: 'Hola {proveedor}, necesito:\n{lista}\n¿Me pasás precio y si tenés?' },
};
// Para mostrar cómo queda mientras se escribe.
export const EJEMPLO = {
  nombre: 'Laura', taller: 'mi taller', auto: 'Fiat Cronos', patente: 'AF 100 BC', trabajo: 'Cambio de pastillas', total: '$ 85.000', link: 'https://…', deuda: 'El total es $ 85.000.', fecha: 'lunes 4 de mayo a las 9:00', service: 'el service',
  lista: '• Primero\n• Segundo', detalle: '• Pastillas de freno gastadas', numero: '12', factura: 'Factura B 0001-00000012', orden: 'orden de compra 345', proveedor: 'Repuestos Sur',
};

// Un dato que falta se saca con lo que lo rodea: el paréntesis, la coma o el renglón vacío.
export function completar(modelo, datos) {
  const hay = k => String(datos[k] ?? '').trim();
  return modelo.replace(/\{(\w+)\}/g, (t, k) => (k in datos ? (hay(k) ? t : '\uE000') : t))
    .replace(/^\uE000\n/gm, '').replace(/\(\uE000\)/g, '\uE000').replace(/, *\uE000(?=,)/g, '').replace(/ *\uE000/g, '').replace(/ +([,.])/g, '$1').replace(/^ +/gm, '')
    .replace(/\{(\w+)\}/g, (t, k) => (k in datos ? hay(k) : t)).trim();
}
export const modeloDe = id => guardado().mensajes?.[id] || MENSAJES[id].de;
export function mensaje(id, datos, modelo = modeloDe(id)) {
  const { fijo } = MENSAJES[id];
  return completar(fijo && !modelo.includes(`{${fijo}}`) ? `${modelo}\n{${fijo}}` : modelo, datos);
}
