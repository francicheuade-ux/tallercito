export const avisar = (texto, tipo = 'ok') => window.dispatchEvent(new CustomEvent('tallercito:aviso', { detail: { texto, tipo } }));
// contexto: { trabajoId } | { alPatente } | { alCodigo } | { alLugar } | { lugar }
export const escanear = contexto => window.dispatchEvent(new CustomEvent('tallercito:escanear', { detail: contexto || null }));

// Corre una acción y avisa el resultado. Devuelve false si falló.
export async function hacer(accion, exito) {
  try {
    const r = await accion();
    if (exito) avisar(exito);
    return r ?? true;
  } catch (e) {
    console.error(e);
    avisar('No se pudo guardar. Revisá la conexión y probá de nuevo.', 'error');
    return false;
  }
}
