import { useEffect, useRef, useState } from 'react';
import { X, ChevronLeft, ChevronDown, Search, Minus, Plus, CircleCheck, TriangleAlert } from 'lucide-react';
import { formatearPatente, esPatenteVieja } from '../nucleo/reglas';
import { volver } from './ruta';
import { hacer } from './avisos';

export function Patente({ p, grande }) {
  const txt = formatearPatente(p);
  if (!txt) return <span className="patente vacia">Sin patente</span>;
  return <span className={`patente ${esPatenteVieja(p) ? 'vieja' : ''} ${grande ? 'grande' : ''}`}>{txt}</span>;
}

export function Cabecera({ titulo, detalle, atras, children }) {
  return (
    <header className="cabecera">
      {atras && <button type="button" className="icono-btn" onClick={() => volver(...atras)} aria-label="Volver"><ChevronLeft /></button>}
      <div className="textos"><h1>{titulo}</h1>{detalle && <p>{detalle}</p>}</div>
      {children && <div className="acciones">{children}</div>}
    </header>
  );
}

// En el celular, lo que no se usa siempre queda en un renglón que se abre. En la compu se ve todo.
export function Pliegue({ plegar, titulo, dato, abierto = false, children }) {
  if (!plegar) return children;
  return <details className="pliegue" open={abierto}><summary><b>{titulo}</b>{dato && <span className="dato">{dato}</span>}<ChevronDown aria-hidden /></summary>{children}</details>;
}

// Avisa que se siguió lo que había quedado a medias.
export function Recuperado({ deCero }) {
  return <div className="alerta calma recuperado"><span>Seguís con lo que habías dejado a medias.</span><button type="button" className="enlace" onClick={deCero}>Empezar de cero</button></div>;
}

export function Buscador({ valor, cambiar, placeholder, foco }) {
  return (
    <label className="buscador"><Search aria-hidden />
      <input type="search" value={valor} onChange={e => cambiar(e.target.value)} placeholder={placeholder} aria-label={placeholder} autoComplete="off" data-foco={foco} />
    </label>
  );
}

export function Pestanas({ opciones, valor, cambiar, etiqueta }) {
  const ref = useRef(null);
  // En pantallas angostas la pestaña elegida queda siempre a la vista.
  useEffect(() => {
    const c = ref.current, b = c.querySelector('[aria-pressed=true]');
    if (b) c.scrollLeft = b.offsetLeft - c.offsetLeft - (c.clientWidth - b.offsetWidth) / 2;
  }, [valor]);
  return (
    <div ref={ref} className="pestanas" role="group" aria-label={etiqueta}>
      {opciones.map(o => (
        <button key={o.id} type="button" aria-pressed={valor === o.id} onClick={() => cambiar(o.id)}>
          {o.titulo}{o.cuenta > 0 && <span className="cuenta">{o.cuenta}</span>}
        </button>
      ))}
    </div>
  );
}

// Ventana sobre la pantalla: desde abajo en el celular, centrada en la compu.
// El aviso de cierre puede llegar tarde: si ya se volvió a abrir, no cuenta.
// En el teléfono la hoja se cierra arrastrándola desde el título, como las del sistema.
// Solo desde ahí: así no se pierde lo escrito por un movimiento de más.
function arrastrar(e, cerrar) {
  const d = e.currentTarget.closest('dialog');
  if (e.pointerType === 'mouse' || e.target.closest('button') || !matchMedia('(max-width:959px)').matches) return;
  const tira = e.currentTarget, y0 = e.clientY, t0 = performance.now();
  let dy = 0;
  tira.setPointerCapture(e.pointerId);
  d.style.transition = 'none';
  const mover = m => { dy = Math.max(0, m.clientY - y0); d.style.transform = `translateY(${dy}px)`; };
  const soltar = f => {
    ['pointermove', 'pointerup', 'pointercancel'].forEach(n => tira.removeEventListener(n, n === 'pointermove' ? mover : soltar));
    const rapido = dy > 40 && dy / (performance.now() - t0) > 0.6;
    const cierra = f.type === 'pointerup' && (dy > 120 || rapido);
    d.style.transition = 'transform .18s ease-out';
    d.style.transform = cierra ? 'translateY(100%)' : '';
    setTimeout(() => { if (cierra) cerrar(); d.style.transition = ''; d.style.transform = ''; }, 180);
  };
  tira.addEventListener('pointermove', mover);
  tira.addEventListener('pointerup', soltar);
  tira.addEventListener('pointercancel', soltar);
}

export function Hoja({ abierta, cerrar, titulo, children, ancha }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (abierta && !d.open) { d.showModal(); d.querySelector('[data-foco]')?.focus(); }
    if (!abierta && d.open) d.close();
  }, [abierta]);
  return (
    <dialog ref={ref} className={`hoja ${ancha ? 'ancha' : ''}`} aria-label={titulo} onClose={e => { if (e.target === ref.current && !ref.current.open) cerrar(); }} onCancel={e => { if (e.target !== ref.current) e.stopPropagation(); }}
      onPointerDown={e => { if (e.target === ref.current) cerrar(); }}>
      {abierta && (
        <div className="hoja-cuerpo">
          <div className="hoja-titulo" onPointerDown={e => arrastrar(e, cerrar)}><h2>{titulo}</h2><button type="button" className="icono-btn" onClick={cerrar} aria-label="Cerrar"><X /></button></div>
          {children}
        </div>
      )}
    </dialog>
  );
}

export function Campo({ etiqueta, error, ayuda, children, className = '' }) {
  return (
    <label className={`campo ${error ? 'con-error' : ''} ${className}`}>
      <span className="etiqueta">{etiqueta}</span>
      {children}
      {error ? <span className="msj-error" role="alert">{error}</span> : ayuda && <span className="ayuda">{ayuda}</span>}
    </label>
  );
}

// Campo de dinero: teclado numérico y signo pesos adentro.
export function Plata({ valor, cambiar, ...resto }) {
  return <span className="campo-plata"><span aria-hidden>$</span><input inputMode="decimal" value={valor} onChange={e => cambiar(e.target.value)} {...resto} /></span>;
}

export function Contador({ valor, cambiar, min = 0, etiqueta = '' }) {
  return (
    <span className="contador">
      <button type="button" onClick={() => cambiar(Math.max(min, valor - 1))} aria-label={`Menos ${etiqueta}`}><Minus /></button>
      <span>{String(valor).replace('.', ',')}</span>
      <button type="button" onClick={() => cambiar(valor + 1)} aria-label={`Más ${etiqueta}`}><Plus /></button>
    </span>
  );
}

export function Vacio({ icono: I, titulo, children }) {
  return <div className="vacio">{I && <I aria-hidden />}<strong>{titulo}</strong>{children && <div>{children}</div>}</div>;
}

export const Estado = ({ tipo, children }) => <span className={`estado ${tipo}`}>{children}</span>;

// Botón que muestra que está guardando y no deja tocar dos veces.
export function Boton({ alTocar, exito, luego, children, className = 'btn', disabled, ...resto }) {
  const [ocupado, setOcupado] = useState(false);
  return (
    <button type="button" className={className} disabled={ocupado || disabled} {...resto} onClick={async () => {
      setOcupado(true);
      const r = await hacer(alTocar, exito);
      setOcupado(false);
      if (r) luego?.(r);
    }}>{children}</button>
  );
}

export function Confirmar({ abierta, cerrar, titulo, texto, boton, clase = 'peligro', accion, exito, luego }) {
  return (
    <Hoja abierta={abierta} cerrar={cerrar} titulo={titulo}>
      <p className="suave">{texto}</p>
      <div className="pie-hoja">
        <button type="button" className="btn" onClick={cerrar}>Cancelar</button>
        <Boton className={`btn ${clase}`} alTocar={accion} exito={exito} luego={luego}>{boton}</Boton>
      </div>
    </Hoja>
  );
}

export function Avisos() {
  const [a, setA] = useState(null);
  const ref = useRef(null);
  useEffect(() => {
    let t;
    // Se vuelve a abrir en cada aviso para quedar siempre por encima de las hojas.
    const mostrar = e => { const c = ref.current; if (c?.showPopover) { if (c.matches(':popover-open')) c.hidePopover(); c.showPopover(); } setA({ ...e.detail, n: Date.now() }); clearTimeout(t); t = setTimeout(() => setA(null), e.detail.tipo === 'error' ? 6000 : 2600); };
    const fallo = () => mostrar({ detail: { tipo: 'error', texto: 'Un cambio no se pudo guardar en la nube. Revisá la última carga.' } });
    window.addEventListener('tallercito:aviso', mostrar);
    window.addEventListener('tallercito:fallo', fallo);
    return () => { window.removeEventListener('tallercito:aviso', mostrar); window.removeEventListener('tallercito:fallo', fallo); };
  }, []);
  return (
    <div ref={ref} popover="manual" className="avisos" role="status" aria-live="polite">
      {a && <div key={a.n} className={`aviso ${a.tipo}`}>{a.tipo === 'error' ? <TriangleAlert /> : <CircleCheck />}{a.texto}</div>}
    </div>
  );
}
