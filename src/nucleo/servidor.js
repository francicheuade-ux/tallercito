// Lo que corre en el servidor: el asistente y la factura electrónica. Si no están activados, la
// app no los muestra. El código del taller se escribe una vez por aparato y queda guardado ahí.
import { useEffect, useState } from 'react';

const LUGAR = 'tallercito:codigo', NADA = { asistente: false, factura: '' };
export const codigoGuardado = () => { try { return localStorage.getItem(LUGAR) || ''; } catch { return ''; } };
export const guardarCodigo = v => { try { localStorage.setItem(LUGAR, v.trim()); } catch { /* modo privado: se pide otra vez */ } };

let pedido;
const estado = () => (pedido ||= fetch('/api/estado').then(r => (r.ok ? r.json() : NADA)).catch(() => { pedido = null; return NADA; }));
export function useServidor() {
  const [e, setE] = useState(NADA);
  useEffect(() => { let vivo = true; estado().then(x => vivo && setE({ ...NADA, ...x })); return () => { vivo = false; }; }, []);
  return e;
}

export class ErrorServidor extends Error { constructor(m, datos = {}) { super(m); this.datos = datos; } }
const SIN_RED = 'No hay conexión con el servidor. Revisá internet.';
async function pedir(ruta, datos, signal) {
  const r = await fetch(ruta, { method: 'POST', signal, headers: { 'Content-Type': 'application/json', 'X-Taller': encodeURIComponent(codigoGuardado()) }, body: JSON.stringify(datos) });
  if (r.ok) return r;
  const d = await r.json().catch(() => ({}));
  if (d.codigo) guardarCodigo('');
  throw new ErrorServidor(d.error || 'El servidor no contestó bien. Probá en un rato.', d);
}

// sinRespuesta: el pedido pudo haber llegado aunque no volvió la respuesta.
export async function pedirFactura(datos) {
  try { return await (await pedir('/api/factura', datos)).json(); } catch (e) {
    if (e instanceof ErrorServidor && e.datos.error) throw e;
    throw new ErrorServidor(e instanceof ErrorServidor ? e.message : SIN_RED, { incierto: datos.accion === 'emitir' });
  }
}

export async function investigar(datos, alAvanzar, signal) {
  const r = await pedir('/api/investigar', datos, signal);
  const lector = r.body.getReader(), dec = new TextDecoder();
  let resto = '', fin = null;
  for (;;) {
    const { done, value } = await lector.read();
    resto += done ? '' : dec.decode(value, { stream: true });
    const l = resto.split('\n'); resto = l.pop();
    for (const x of l.filter(Boolean).map(t => JSON.parse(t))) {
      if (x.error) throw new ErrorServidor(x.error);
      if (x.fin) fin = x; else alAvanzar(x);
    }
    if (done) break;
  }
  if (!fin) throw new ErrorServidor('Se cortó la conexión antes de terminar.');
  return fin;
}
