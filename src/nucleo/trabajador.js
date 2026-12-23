// Habla con un worker como si fuera una función: la cámara nunca se traba mientras se lee.
export function trabajador(crear) {
  let w, n = 0;
  const espera = new Map();
  const cerrar = error => { espera.forEach(p => p.mal(error)); espera.clear(); w?.terminate(); w = null; };
  return {
    pedir(datos, pasar = []) {
      if (!w) {
        w = crear();
        w.onmessage = ({ data: { id, ok, error } }) => { const p = espera.get(id); espera.delete(id); if (error) p?.mal(new Error(error)); else p?.bien(ok); };
        w.onerror = e => cerrar(new Error(e.message || 'No se pudo abrir el lector'));
      }
      return new Promise((bien, mal) => { espera.set(++n, { bien, mal }); w.postMessage({ id: n, ...datos }, pasar); });
    },
    cerrar: () => cerrar(new Error('cerrado')),
  };
}

export const atender = tarea => {
  self.onmessage = async ({ data: { id, ...datos } }) => {
    try { self.postMessage({ id, ok: await tarea(datos) }); } catch (e) { self.postMessage({ id, error: String(e?.message || e) }); }
  };
};
