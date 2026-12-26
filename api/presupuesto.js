// Lo único que ve el cliente cuando abre su link: ese presupuesto, sus fotos y nada más.
// La página no se conecta a la base. Lee y contesta por acá, con un link que no se puede adivinar.
import { Problema, fallo, responder } from './_lib/taller.js';

// Es la clave pública de la app (ver src/nucleo/firebase.js), no un secreto.
const CLAVE = 'AIzaSyA9hkOhPuuNjl93J5Xbhjc601TfiL_S13U';
const BASE = 'https://firestore.googleapis.com/v1/projects/tallercito-f1050/databases/(default)/documents/artifacts/tallercito-francisco/public/data';

let pase = { valor: '', vence: 0 };
async function entrar() {
  if (pase.vence > Date.now()) return pase.valor;
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${CLAVE}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"returnSecureToken":true}', signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error(`Firebase no dio acceso: ${r.status}`);
  pase = { valor: (await r.json()).idToken, vence: Date.now() + 50 * 60000 };
  return pase.valor;
}
const base = async (ruta, opciones = {}) => fetch(`${BASE}/${ruta}`, { ...opciones, headers: { Authorization: `Bearer ${await entrar()}`, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(10000) });

const texto = (d, k) => d.fields?.[k]?.stringValue || '';
async function buscar(t) {
  if (!/^[A-Za-z0-9]{24}$/.test(t || '')) throw new Problema('Este link no es válido', {}, 404);
  const r = await base(`aprobaciones/${t}`);
  if (r.status === 404) throw new Problema('Este presupuesto ya no está disponible', {}, 404);
  if (!r.ok) throw new Error(`Base: ${r.status}`);
  const d = await r.json();
  if (d.fields?.anulado?.booleanValue) throw new Problema('Este presupuesto cambió o ya no está vigente', { anulado: true }, 410);
  return d;
}
const paraCliente = d => {
  const { fotos, ...datos } = JSON.parse(texto(d, 'datos'));
  return { ...datos, fotos: (fotos || []).length, respuesta: texto(d, 'respuesta'), nombre: texto(d, 'nombre'), fecha: texto(d, 'fecha') };
};

export async function GET(request) {
  try {
    const q = new URL(request.url).searchParams, d = await buscar(q.get('t'));
    if (!q.has('foto')) return responder(paraCliente(d));
    // La foto se pide por su lugar en este presupuesto: no hay forma de pedir una de otro.
    const id = (JSON.parse(texto(d, 'datos')).fotos || [])[Number(q.get('foto'))];
    if (!id) throw new Problema('Esa foto no está', {}, 404);
    const r = await base(`photos/${encodeURIComponent(id)}`);
    const m = r.ok && /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(texto(await r.json(), 'data'));
    if (!m) throw new Problema('Esa foto no está', {}, 404);
    return new Response(Buffer.from(m[2], 'base64'), { headers: { 'Content-Type': m[1], 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff' } });
  } catch (e) { return fallo(e); }
}

const corto = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
export async function POST(request) {
  try {
    const crudo = await request.text();
    if (crudo.length > 4000) throw new Problema('El mensaje es demasiado largo', {}, 413);
    let p; try { p = JSON.parse(crudo) || {}; } catch { throw new Problema('No se entendió el pedido'); }
    if (!['si', 'no'].includes(p.respuesta)) throw new Problema('No se entendió la respuesta');
    const nombre = corto(p.nombre, 80), mensaje = corto(p.mensaje, 400);
    if (p.respuesta === 'si' && nombre.length < 3) throw new Problema('Escribí tu nombre y apellido');
    const d = await buscar(p.t);
    // Lo aprobado queda firme. Un «no» sí se puede cambiar por un «sí».
    if (texto(d, 'respuesta') === 'si') return responder(paraCliente(d));
    const campos = { respuesta: p.respuesta, nombre, mensaje, fecha: new Date().toISOString() };
    // Solo se guarda si nadie lo cambió desde que se leyó: no se aprueba un presupuesto que se acaba de corregir.
    const q = new URLSearchParams([...Object.keys(campos).map(k => ['updateMask.fieldPaths', k]), ['currentDocument.updateTime', d.updateTime]]);
    const r = await base(`aprobaciones/${p.t}?${q}`, { method: 'PATCH', body: JSON.stringify({ fields: Object.fromEntries(Object.entries(campos).map(([k, v]) => [k, { stringValue: v }])) }) });
    if ([400, 404, 409, 412].includes(r.status)) throw new Problema('El presupuesto cambió recién. Volvé a abrir el link.', {}, 409);
    if (!r.ok) throw new Error(`Base: ${r.status}`);
    return responder(paraCliente(await r.json()));
  } catch (e) { return fallo(e); }
}
