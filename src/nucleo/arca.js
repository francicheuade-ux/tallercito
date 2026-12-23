// Datos fiscales con los códigos que usa ARCA. Hoy la factura se emite en la web de ARCA y se
// anota acá; se guarda con estos datos para que la emisión directa solo tenga que enviarlos.
import { IVA, num } from './reglas';

export const TIPOS = { 'Factura A': 1, 'Factura B': 6 };
export const CONDICIONES = [
  { id: 5, titulo: 'Consumidor final' },
  { id: 1, titulo: 'Responsable inscripto' },
  { id: 6, titulo: 'Monotributista' },
  { id: 4, titulo: 'Exento' },
];
const ALICUOTA_21 = 5;
const SERVICIOS_Y_PRODUCTOS = 3;

export const condicionDe = (cliente, organismo) => Number(cliente?.condicionIva) || (organismo ? 4 : 5);
export const tipoPara = condicion => ([1, 6].includes(condicion) ? 'Factura A' : 'Factura B');

// "1-123" → { puntoVenta: 1, numero: 123, texto: "0001-00000123" }
export function leerNumero(v) {
  const m = String(v || '').trim().match(/^(\d{1,5})\s*-\s*(\d{1,8})$/);
  if (!m) return null;
  return { puntoVenta: Number(m[1]), nro: Number(m[2]), numero: `${m[1].padStart(4, '0')}-${m[2].padStart(8, '0')}` };
}

const dos = n => Math.round(n * 100) / 100;

export function armarFactura(f, cliente, condicion) {
  const total = dos(num(f.monto)), neto = dos(total / (1 + IVA / 100));
  const doc = String(cliente?.cuit || '').replace(/\D/g, '');
  return {
    tipo: f.tipo, fecha: f.fecha, detalle: f.detalle.trim(), monto: total, ...leerNumero(f.numero),
    neto, iva: dos(total - neto), origen: 'manual',
    arca: {
      CbteTipo: TIPOS[f.tipo], Concepto: SERVICIOS_Y_PRODUCTOS, IvaId: ALICUOTA_21,
      // 80 = CUIT, 96 = DNI, 99 = sin identificar
      DocTipo: doc.length === 11 ? 80 : doc.length >= 7 ? 96 : 99, DocNro: doc.length >= 7 ? doc : '0', CondicionIVAReceptorId: condicion,
    },
  };
}
