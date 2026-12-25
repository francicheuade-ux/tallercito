// Emite facturas en ARCA. El número se reserva antes de pedirla: si se corta la conexión, se
// vuelve a pedir ese mismo número y ARCA dice si ya existe. Así no sale dos veces.
import { Problema, fallo, leerPedido, modoFactura, responder } from './_lib/taller.js';
import { conseguirPase, consultar, datosArca, solicitar, ultimo } from './_lib/arca.js';

export const maxDuration = 120;

const DIA = /^20\d{6}$/;
const importe = v => { const n = Number(v); if (!Number.isFinite(n) || n <= 0 || n > 1e12) throw new Problema('El importe no es válido'); return Math.round(n * 100) / 100; };
function cuitValido(c) {
  if (!/^\d{11}$/.test(c)) return false;
  const s = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2].reduce((t, k, i) => t + k * c[i], 0), d = (11 - (s % 11)) % 11;
  return d === Number(c[10]);
}
export function revisar(x = {}) {
  const f = { tipo: Number(x.tipo), docTipo: Number(x.docTipo), docNro: String(x.docNro ?? ''), condicion: Number(x.condicion), fecha: String(x.fecha), desde: String(x.desde), hasta: String(x.hasta), vence: String(x.vence), total: importe(x.total) };
  if (![1, 6].includes(f.tipo)) throw new Problema('Solo se emiten facturas A y B');
  if (f.docTipo === 80 ? !cuitValido(f.docNro) : f.docTipo === 96 ? !/^\d{7,8}$/.test(f.docNro) : !(f.docTipo === 99 && f.docNro === '0')) throw new Problema(f.docTipo === 80 ? 'El CUIT del cliente está mal escrito' : 'El documento del cliente no es válido');
  if (f.tipo === 1 && f.docTipo !== 80) throw new Problema('Para la Factura A hace falta el CUIT del cliente');
  if (!(f.tipo === 1 ? [1, 6] : [4, 5]).includes(f.condicion)) throw new Problema('El tipo de factura no corresponde a la condición de IVA del cliente');
  if (![f.fecha, f.desde, f.hasta, f.vence].every(d => DIA.test(d))) throw new Problema('Falta una fecha');
  if (f.desde > f.hasta || f.vence < f.fecha) throw new Problema('Las fechas están cruzadas');
  // El neto y el IVA se calculan acá: no se confía en lo que mande la app.
  f.neto = Math.round(f.total / 1.21 * 100) / 100;
  f.iva = Math.round((f.total - f.neto) * 100) / 100;
  return f;
}

export async function POST(request) {
  let nuevo;
  try {
    const p = await leerPedido(request);
    if (!modoFactura()) throw new Problema('La factura electrónica no está activada', {}, 503);
    const a = datosArca(), f = p.accion === 'emitir' ? revisar(p.factura) : null, tipo = f ? f.tipo : Number(p.tipo), base = { modo: a.modo, cuit: a.cuit, puntoVenta: a.ptoVta };
    if (![1, 6].includes(tipo)) throw new Problema('Solo se emiten facturas A y B');
    // Una app abierta desde antes del cambio de modo no puede emitir una real creyendo que es prueba.
    if (f && p.modo !== a.modo) throw new Problema('Cambió el modo de facturación. Cerrá y volvé a abrir la app.', {}, 409);
    const pase = await conseguirPase(a, p.pase);
    nuevo = pase.nuevo;
    const u = await ultimo(a, pase, tipo);
    if (p.accion === 'proxima') return responder({ ...base, nro: u + 1, pase: nuevo });
    if (!f) throw new Problema('No se entendió el pedido');
    const nro = Number(p.nro);
    if (!Number.isInteger(nro) || nro < 1) throw new Problema('Falta el número de factura');
    if (nro <= u) {
      const e = await consultar(a, pase, tipo, nro);
      if (p.reintento && e.resultado === 'A' && e.docTipo === f.docTipo && e.docNro === f.docNro && e.fecha === f.fecha && Math.abs(e.total - f.total) < 0.01) return responder({ ...base, nro, cae: e.cae, caeVence: e.caeVence, avisos: [], recuperada: true, pase: nuevo });
      throw new Problema('Ese número lo usó otra factura. No se emitió nada para esta orden.', { tomado: true }, 409);
    }
    if (nro > u + 1) throw new Problema('El número no es el que sigue en ARCA. No se emitió nada.', { tomado: true }, 409);
    return responder({ ...base, nro, ...(await solicitar(a, pase, nro, f)), pase: nuevo });
  } catch (e) {
    if (e instanceof Problema && nuevo) e.datos.pase = nuevo;
    return fallo(e);
  }
}
