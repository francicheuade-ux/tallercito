// Lo común a las funciones del servidor. Nada funciona sin el código del taller, que se carga
// en Vercel (TALLER_CODIGO) y se escribe una sola vez en cada teléfono o compu.
import { createHash, timingSafeEqual } from 'node:crypto';

export const responder = (datos, status = 200) => Response.json(datos, { status, headers: { 'Cache-Control': 'no-store' } });
export class Problema extends Error { constructor(mensaje, datos = {}, status = 400) { super(mensaje); this.datos = datos; this.status = status; } }

const hash = v => createHash('sha256').update(String(v)).digest();
const codigo = () => (process.env.TALLER_CODIGO || '').trim();
// Corto se adivina probando: si tiene menos de 12 caracteres, todo queda apagado.
export const hayCodigo = () => codigo().length >= 12;
export const asistenteActivo = () => hayCodigo() && process.env.ASISTENTE === 'si' && !!process.env.GEMINI_API_KEY && !!process.env.TAVILY_API_KEY;
export const modoFactura = () => (hayCodigo() && process.env.ARCA_CUIT && process.env.ARCA_PTO_VTA && process.env.ARCA_CERT && process.env.ARCA_KEY ? (process.env.ARCA_MODO === 'real' ? 'real' : 'prueba') : '');

// Viaja codificado: un encabezado no acepta acentos ni eñes.
const recibido = r => { try { return decodeURIComponent(r.headers.get('x-taller') || '').trim(); } catch { return ''; } };
export async function leerPedido(request) {
  if (!hayCodigo()) throw new Problema('Esta función todavía no está activada', {}, 503);
  if (!timingSafeEqual(hash(recibido(request)), hash(codigo()))) throw new Problema('El código del taller no es correcto', { codigo: true }, 401);
  const txt = await request.text();
  if (txt.length > 20000) throw new Problema('El pedido es demasiado largo', {}, 413);
  try { return JSON.parse(txt); } catch { throw new Problema('No se entendió el pedido'); }
}
export const fallo = e => {
  if (e instanceof Problema) return responder({ error: e.message, ...e.datos }, e.status);
  console.error(e?.name, e?.message);
  return responder({ error: 'Algo falló en el servidor. Probá de nuevo en un rato.' }, 500);
};
