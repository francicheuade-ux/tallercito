import { useCallback, useEffect, useRef } from 'react';
import { borrarBorrador, guardarBorrador } from '../nucleo/borrador';
import { avisar } from './avisos';

// Va guardando lo escrito. Si está igual que al abrir, no deja nada. Devuelve cómo darlo por terminado.
export function useBorrador(clave, base, datos, recuperado) {
  const ahora = JSON.stringify(datos), inicio = useRef(ahora), cerrado = useRef(false), sucio = useRef(false);
  useEffect(() => {
    if (cerrado.current) return;
    sucio.current = ahora !== inicio.current;
    if (sucio.current) guardarBorrador(clave, base, JSON.parse(ahora));
    else if (!recuperado) borrarBorrador(clave);
  }, [ahora, clave, base, recuperado]);
  useEffect(() => () => { if (sucio.current && !cerrado.current) avisar('Lo que escribiste quedó guardado en este equipo'); }, []);
  return useCallback(() => { cerrado.current = true; borrarBorrador(clave); }, [clave]);
}
