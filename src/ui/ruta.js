import { useEffect, useLayoutEffect, useSyncExternalStore } from 'react';

const leer = () => location.hash;
const suscribir = f => { window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); };
const altura = new Map();
let pasos = 0;
let volviendo = false;
let propia = false;
// popstate también salta cuando la app cambia el hash: solo cuenta como "atrás" si no lo pidió ella.
window.addEventListener('popstate', () => {
  volviendo = !propia;
  if (volviendo && pasos > 0) pasos--;
  propia = false;
});

const armar = partes => '#/' + partes.filter(Boolean).map(encodeURIComponent).join('/');

export const ir = (...partes) => {
  const destino = armar(partes);
  if (destino === location.hash) return;
  altura.set(location.hash, window.scrollY);
  pasos++; propia = true;
  location.hash = destino;
};
// Reemplaza la pantalla actual (después de guardar, "atrás" no vuelve al formulario).
export const reemplazar = (...partes) => {
  const destino = armar(partes);
  if (destino === location.hash) return;
  propia = true;
  location.replace(destino);
};
export const volver = (...siNoHay) => { if (pasos > 0) history.back(); else reemplazar(...siNoHay); };

export const useHash = () => useSyncExternalStore(suscribir, leer);

const mq = window.matchMedia('(min-width:960px)');
const oirAncho = f => { mq.addEventListener('change', f); return () => mq.removeEventListener('change', f); };
export const useCompu = () => useSyncExternalStore(oirAncho, () => mq.matches);

export const partir = hash => {
  const [pantalla = 'hoy', id = '', extra = ''] = hash.replace(/^#\//, '').split('/').filter(Boolean).map(decodeURIComponent);
  return { pantalla, id, extra };
};

// En la compu el detalle se abre al lado de la última lista vista.
export const LISTA_DE = { orden: 'taller', presupuesto: 'presupuestos', cliente: 'clientes', producto: 'stock', lugar: 'stock', compra: 'compras' };
let fondo = '';
const anotar = () => {
  const { pantalla } = partir(location.hash);
  if (!LISTA_DE[pantalla]) fondo = location.hash || '#/hoy';
  else if (!fondo) fondo = '#/' + LISTA_DE[pantalla];
};
anotar();
window.addEventListener('hashchange', anotar);
const leerFondo = () => fondo;
export const cerrarDetalle = () => { if (location.hash !== fondo) ir(...fondo.replace(/^#\//, '').split('/').map(decodeURIComponent)); };

export function useRuta() {
  const hash = useHash();
  const detras = useSyncExternalStore(suscribir, leerFondo);
  const compu = useCompu();
  const ruta = partir(hash);
  const entera = ['nueva', 'nuevo'].includes(ruta.id) || ['editar', 'hoja', 'guardado'].includes(ruta.extra);
  const alLado = compu && !!LISTA_DE[ruta.pantalla] && !(entera && ['orden', 'presupuesto', 'compra'].includes(ruta.pantalla));
  // Al volver, la lista queda donde estaba; abrir un detalle al lado no la mueve.
  const posicion = alLado ? detras : hash;
  useLayoutEffect(() => { window.scrollTo(0, volviendo || compu ? altura.get(posicion) || 0 : 0); }, [posicion, compu]);
  useEffect(() => {
    const f = () => altura.set(posicion, window.scrollY);
    window.addEventListener('scrollend', f);
    return () => window.removeEventListener('scrollend', f);
  }, [posicion]);
  return { ...ruta, hash, compu, alLado, detras };
}
