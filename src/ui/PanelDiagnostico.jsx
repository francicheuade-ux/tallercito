import { useState } from 'react';
import { BookOpen, ChevronRight, ListChecks, Plus, Search, Trash2 } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { actualizarOrden } from '../nucleo/acciones';
import { buscarEnWeb, casosDe, diagramasPara, explicar, leerCodigo } from '../nucleo/diagnostico';
import { fechaCorta } from '../nucleo/reglas';
import { vehiculoDe } from '../nucleo/proceso';
import { Boton, Campo, Hoja } from './piezas';
import { ESQUEMAS, Esquema } from './Esquemas';
import { avisar, hacer } from './avisos';
import { ir } from './ruta';

// ── Los códigos que tiró el escáner, dentro de la orden ──
export function PanelDiagnostico({ r }) {
  const vehicles = useDato('vehicles'), diagramas = useDato('diagramas');
  const [nuevo, setNuevo] = useState('');
  const [abierta, setAbierta] = useState('');
  const fallas = r.fallas || [], mios = diagramasPara(diagramas, vehiculoDe(r, vehicles)), f = fallas.find(x => x.codigo === abierta);
  const sumar = async e => {
    e.preventDefault();
    const cs = nuevo.split(/[,;]+|\s+(?=[pcbuPCBU][0-3oO])/).filter(t => t.trim()), leidos = cs.map(leerCodigo);
    if (!cs.length) return;
    if (leidos.includes('')) { avisar('Un código es una letra y cuatro números, como P0301', 'error'); return; }
    const faltan = [...new Set(leidos)].filter(c => !fallas.some(x => x.codigo === c));
    if (faltan.length && !(await hacer(() => actualizarOrden(r.id, { fallas: [...fallas, ...faltan.map(codigo => ({ codigo, solucion: '' }))] }), faltan.length === 1 ? 'Código anotado' : 'Códigos anotados'))) return;
    setNuevo('');
  };
  return (
    <section className="panel">
      <div className="titulo-panel"><h2>Diagnóstico</h2>{mios.length > 0 && <button className="enlace" onClick={() => ir('diagnostico', 'biblioteca')}><BookOpen />{mios.length === 1 ? '1 diagrama' : `${mios.length} diagramas`}</button>}</div>
      {fallas.length > 0 && <div className="lista" style={{ marginBottom: 12 }}>{fallas.map(x => <button className="fila" key={x.codigo} onClick={() => setAbierta(x.codigo)}><span className="codigo">{x.codigo}</span><span className="medio"><span className="t">{explicar(x.codigo).titulo}</span>{x.solucion && <span className="d positivo">Era: {x.solucion}</span>}</span><ChevronRight aria-hidden /></button>)}</div>}
      <form className="con-boton nueva-tarea" onSubmit={sumar}><input value={nuevo} onChange={e => setNuevo(e.target.value)} placeholder="Código del escáner, como P0301" aria-label="Código de falla" autoCapitalize="characters" autoComplete="off" spellCheck={false} enterKeyHint="done" /><button className="btn gris" aria-label="Agregar código" disabled={!nuevo.trim()}><Plus /></button></form>
      <Hoja abierta={!!f} cerrar={() => setAbierta('')} titulo={abierta} ancha>{f && <><DetalleCodigo codigo={f.codigo} r={r} /><Solucion key={f.codigo} r={r} f={f} cerrar={() => setAbierta('')} /></>}</Hoja>
    </section>
  );
}

function Solucion({ r, f, cerrar }) {
  const [txt, setTxt] = useState(f.solucion || '');
  const guardar = l => actualizarOrden(r.id, { fallas: l });
  return (
    <form className="formulario" onSubmit={async e => { e.preventDefault(); if (await hacer(() => guardar(r.fallas.map(x => (x.codigo === f.codigo ? { ...x, solucion: txt.trim() } : x))), 'Guardado')) cerrar(); }}>
      <Campo etiqueta="Qué era" ayuda="Cuando lo resuelvas, anotalo: la próxima vez que salga este código te lo muestro."><input value={txt} onChange={e => setTxt(e.target.value)} placeholder="Bobina del cilindro 1 quemada" /></Campo>
      <button className="btn primario">Guardar</button>
      <Boton className="enlace rojo" alTocar={() => guardar(r.fallas.filter(x => x.codigo !== f.codigo))} exito="Código quitado" luego={cerrar}><Trash2 />Quitar código</Boton>
    </form>
  );
}

// Qué significa, qué mirar y qué pasó las otras veces. Con una orden abierta, suma las tareas.
export function DetalleCodigo({ codigo, r }) {
  const repairs = useDato('repairs'), vehicles = useDato('vehicles');
  const [ver, setVer] = useState(false);
  const k = explicar(codigo), casos = casosDe(codigo, repairs, r?.id), v = r && vehiculoDe(r, vehicles);
  const auto = v ? [v.make, v.model, v.year].filter(Boolean).join(' ') : r?.vehicle;
  const faltan = k.m.filter(t => !(r?.tareas || []).some(x => x.t === t));
  return (
    <div className="formulario">
      <div><h3 className="titulo-codigo">{k.titulo}</h3><p className="suave">{k.zona}</p></div>
      {!k.conocido && <p>{k.marca ? 'Cada marca le da su propio significado. Buscalo con la marca y el modelo del auto.' : 'Buscalo con la marca y el modelo del auto.'}</p>}
      {k.ojo && <div className="alerta mal">{k.ojo}</div>}
      {casos.length > 0 && <div><h4 className="grupo-titulo">En tu taller</h4><div className="lista bordeada">{casos.slice(0, 5).map(c => <button type="button" className="fila" key={c.r.id} onClick={() => ir('orden', c.r.id)}><span className="medio"><span className="t">{c.solucion || 'Sin anotar qué era'}</span><span className="d">{c.r.vehicle}, {fechaCorta(c.r.date)}</span></span></button>)}</div></div>}
      {k.m.length > 0 && <div><h4 className="grupo-titulo">Qué mirar, en orden</h4><ol className="medir">{k.m.map(t => <li key={t}>{t}</li>)}</ol></div>}
      {ver && <Esquema id={k.e} />}
      <div className="botones">
        {r && r.status !== 'entregado' && faltan.length > 0 && <Boton className="btn chico" alTocar={() => actualizarOrden(r.id, { tareas: [...(r.tareas || []), ...faltan.map(t => ({ t, ok: false }))] })} exito="Sumado a las tareas"><ListChecks />Pasar a tareas</Boton>}
        {k.e && !ver && <button type="button" className="btn chico" onClick={() => setVer(true)}><BookOpen />Cómo medir: {ESQUEMAS.find(x => x.id === k.e).titulo.toLowerCase().replace('can', 'CAN')}</button>}
        <a className="btn chico" href={buscarEnWeb(codigo, auto, 'diagrama')} target="_blank" rel="noreferrer"><Search />Buscar en la web</a>
      </div>
    </div>
  );
}
