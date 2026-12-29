// Lo que se está escribiendo en un formulario. Queda en el equipo hasta guardarlo, por si se sale a la mitad.
// base: cómo estaba lo original. Si cambió mientras tanto, el borrador ya no sirve y no se usa.
const CLAVE = 'tm_borradores', DIAS = 3;
const todos = () => {
  try {
    const b = JSON.parse(localStorage.getItem(CLAVE)) || {};
    return Object.fromEntries(Object.entries(b).filter(([, x]) => Date.now() - x.cuando < DIAS * 864e5));
  } catch { return {}; }
};
const guardar = b => { try { if (Object.keys(b).length) localStorage.setItem(CLAVE, JSON.stringify(b)); else localStorage.removeItem(CLAVE); } catch { /* sin guardar */ } };
export const leerBorrador = (clave, base = '') => { const x = todos()[clave]; return x && x.base === base ? x.datos : null; };
export const guardarBorrador = (clave, base, datos) => guardar({ ...todos(), [clave]: { base, datos, cuando: Date.now() } });
export const borrarBorrador = clave => { const b = todos(); if (clave in b) { delete b[clave]; guardar(b); } };
