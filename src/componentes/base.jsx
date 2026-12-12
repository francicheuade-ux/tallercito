/* eslint-disable react-refresh/only-export-components -- proveedor y sus hooks van juntos */
import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { formatearPatente, esPatenteVieja } from '../util';

/* ── Íconos (trazos de Lucide) ─────────────────────── */
const TRAZOS = {
  llave: <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />,
  hoja: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8" /></>,
  gente: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
  caja: <><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" /><path d="m3.3 7 8.7 5 8.7-5M12 22V12" /></>,
  mas: <path d="M12 5v14M5 12h14" />,
  lupa: <><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></>,
  tel: <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" />,
  chat: <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z" />,
  atras: <path d="m15 18-6-6 6-6" />,
  menu: <><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /><circle cx="5" cy="12" r="1" /></>,
  auto: <><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9L18.4 10.5 16 7H8L5.6 10.5 3.5 11.1C2.7 11.3 2 12.1 2 13v3c0 .6.4 1 1 1h2" /><circle cx="7" cy="17" r="2" /><circle cx="17" cy="17" r="2" /><path d="M9 17h6" /></>,
  plata: <><rect x="2" y="6" width="20" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /><path d="M6 12h.01M18 12h.01" /></>,
  scan: <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 8v8M11 8v8M15 8v8M18 8v8" />,
  alerta: <><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" /><path d="M12 9v4M12 17h.01" /></>,
  chart: <><path d="M3 3v18h18" /><path d="M18 17V9M13 17V5M8 17v-3" /></>,
  cerrar: <path d="M18 6 6 18M6 6l12 12" />,
  linterna: <path d="M18 6c0 2-2 2-2 4v10a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V10c0-2-2-2-2-4V2h12zM6 6h12M12 12v2" />,
  salir: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5M21 12H9" /></>,
  lapiz: <><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z" /></>,
  camara: <><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z" /><circle cx="12" cy="13" r="3" /></>,
  ajustes: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></>,
};

export function Icono({ n, chico, ...resto }) {
  return <svg className={`ico${chico ? ' chico' : ''}`} viewBox="0 0 24 24" aria-hidden="true" {...resto}>{TRAZOS[n]}</svg>;
}

/* ── Patente ───────────────────────────────────────── */
export function Patente({ p, grande, mini }) {
  if (!p) return null;
  const vieja = esPatenteVieja(p);
  const clase = ['patente', vieja && 'vieja', grande && 'grande'].filter(Boolean).join(' ');
  return (
    <span className={clase} aria-label={`Patente ${formatearPatente(p)}`} style={mini ? { minWidth: 0 } : undefined}>
      {!vieja && <span className="banda">REPÚBLICA ARGENTINA</span>}
      <span className="letras">{formatearPatente(p)}</span>
    </span>
  );
}

/* ── Rutas por hash (el botón atrás del celu funciona) ─ */
const leerRuta = () => {
  const [pantalla = 'taller', id = '', extra = ''] = window.location.hash.replace(/^#\/?/, '').split('/');
  return { pantalla: pantalla || 'taller', id: decodeURIComponent(id), extra: decodeURIComponent(extra) };
};

export function useRuta() {
  const [ruta, setRuta] = useState(leerRuta);
  useEffect(() => {
    const f = () => { setRuta(leerRuta()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  return ruta;
}

export const ir = (...partes) => { window.location.hash = '/' + partes.filter(Boolean).map(encodeURIComponent).join('/'); };
export const volver = destino => { if (window.history.length > 1) window.history.back(); else ir(destino); };

/* ── Avisos ────────────────────────────────────────── */
const Avisos = createContext(() => {});
export const useAviso = () => useContext(Avisos);

export function AvisosProvider({ children }) {
  const [aviso, setAviso] = useState(null);
  const t = useRef();
  const avisar = useCallback((texto, tipo = 'ok') => {
    setAviso({ texto, tipo });
    clearTimeout(t.current);
    t.current = setTimeout(() => setAviso(null), 3200);
  }, []);
  return (
    <Avisos.Provider value={avisar}>
      {children}
      {aviso && <div className={`aviso-flotante ${aviso.tipo === 'error' ? 'error' : ''}`} role="status">{aviso.texto}</div>}
    </Avisos.Provider>
  );
}

/* ── Hoja (panel que sube en el celu, ventana en la compu) ─ */
export function Hoja({ abierta, alCerrar, titulo, children }) {
  const ref = useRef();
  useEffect(() => {
    if (!abierta) return;
    const previo = document.activeElement;
    const tecla = e => { if (e.key === 'Escape') alCerrar(); };
    document.addEventListener('keydown', tecla);
    setTimeout(() => ref.current?.querySelector('input,select,textarea,button')?.focus(), 50);
    return () => { document.removeEventListener('keydown', tecla); previo?.focus?.(); };
  }, [abierta, alCerrar]);
  return (
    <>
      <div className={`velo ${abierta ? 'abierta' : ''}`} onClick={alCerrar} />
      <div ref={ref} className={`hoja ${abierta ? 'abierta' : ''}`} role="dialog" aria-modal="true" aria-label={titulo} aria-hidden={!abierta}>
        <div className="agarre" />
        {titulo && <h2>{titulo}</h2>}
        {abierta && children}
      </div>
    </>
  );
}

/* ── Campo con etiqueta ─────────────────────────────── */
export function Campo({ etiqueta, ayuda, error, children }) {
  return (
    <label className={`campo ${error ? 'error' : ''}`}>
      {etiqueta}{ayuda && <span className="ayuda-campo">{ayuda}</span>}
      {children}
      {error && <span className="msj-error">{error}</span>}
    </label>
  );
}

export function Contador({ valor, cambiar, min = 0, paso = 1, etiqueta = '' }) {
  return (
    <div className="contador">
      <button type="button" onClick={() => cambiar(Math.max(min, valor - paso))} aria-label={`Menos ${etiqueta}`}>−</button>
      <span>{String(valor).replace('.', ',')}</span>
      <button type="button" onClick={() => cambiar(valor + paso)} aria-label={`Más ${etiqueta}`}>+</button>
    </div>
  );
}
