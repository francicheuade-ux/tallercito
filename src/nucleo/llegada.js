// Lo que se va cargando de una entrega. Queda guardado en el equipo: si se corta a la mitad, se sigue después.
const CLAVE = 'tm_llegada';
export const leerLlegada = () => { try { const l = JSON.parse(localStorage.getItem(CLAVE)); return Array.isArray(l) ? l : []; } catch { return []; } };
export const guardarLlegada = l => { try { if (l.length) localStorage.setItem(CLAVE, JSON.stringify(l)); else localStorage.removeItem(CLAVE); } catch { /* sin guardar */ } };
