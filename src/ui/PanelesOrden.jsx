import { useEffect, useRef, useState } from 'react';
import { Play, Square, Plus, X, MessageCircle, FileText, ListChecks, PenLine } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { actualizarOrden, entregar } from '../nucleo/acciones';
import { lista } from '../nucleo/config';
import { NAFTA, RESULTADOS, corriendo, hallazgos, horasTxt, mensajeControl, minutosDe, sumarMeses, textoHallazgo, vehiculoDe } from '../nucleo/proceso';
import { fechaCorta, hoyISO, mensajeWhatsApp, plata, saldoDe, telefonoWhatsApp } from '../nucleo/reglas';
import { esService } from '../nucleo/trabajos';
import { intervalo } from '../nucleo/service';
import { Boton, Campo, Estado, Hoja } from './piezas';
import { avisar, hacer } from './avisos';
import { BotonHablar } from './Hablar';
import { ir } from './ruta';

// Los que se cargan en Ajustes y, si no hay, los usuarios de la app.
// eslint-disable-next-line react-refresh/only-export-components
export function useMecanicos() {
  const c = useDato('config');
  const l = (c.tallerConfig?.mecanicos || []).map(m => m.nombre);
  return l.length ? l : (c.tallerUsers || []).map(u => u.name).filter(Boolean);
}

// ── Quién lo hace, qué falta y cuánto tiempo lleva ──
export function PanelTrabajo({ r, sinHablar }) {
  const mecanicos = useMecanicos(), sesion = useDato('sesion');
  const [nueva, setNueva] = useState('');
  const [, latido] = useState(0);
  const andando = corriendo(r), tareas = r.tareas || [], min = minutosDe(r);
  useEffect(() => {
    if (!andando) return;
    const t = setInterval(() => latido(n => n + 1), 30000);
    return () => clearInterval(t);
  }, [andando]);
  const guardar = (c, txt) => hacer(() => actualizarOrden(r.id, c), txt);
  const reloj = () => {
    const ahora = new Date().toISOString();
    if (andando) return actualizarOrden(r.id, { tiempos: r.tiempos.map(t => (t.hasta ? t : { ...t, hasta: ahora })) });
    return actualizarOrden(r.id, { tiempos: [...(r.tiempos || []), { quien: r.mecanico || sesion.name, desde: ahora }], ...(r.status === 'pendiente' ? { status: 'en_proceso' } : {}) });
  };
  const sumarTarea = e => { e.preventDefault(); if (!nueva.trim()) return; guardar({ tareas: [...tareas, { t: nueva.trim(), ok: false }] }); setNueva(''); };
  return (
    <section className="panel">
      <div className="titulo-panel"><h2>Trabajo</h2>{tareas.length > 0 && <span className="suave">{tareas.filter(t => t.ok).length} de {tareas.length}</span>}</div>
      <div className="mecanico-reloj">
        <select value={r.mecanico || ''} onChange={e => guardar({ mecanico: e.target.value }, e.target.value ? `Lo hace ${e.target.value}` : 'Sin mecánico')} aria-label="Mecánico">
          <option value="">Sin mecánico</option>{[...new Set([...mecanicos, r.mecanico].filter(Boolean))].map(m => <option key={m}>{m}</option>)}</select>
        {r.status !== 'entregado' && <Boton className={`btn ${andando ? 'andando' : ''}`} alTocar={reloj} aria-label={andando ? 'Parar el reloj' : 'Arrancar el reloj'}>{andando ? <Square /> : <Play />}{min >= 1 || andando ? horasTxt(min) : 'Arrancar'}</Boton>}
        {r.status === 'entregado' && min >= 1 && <span className="suave">{horasTxt(min)}</span>}
      </div>
      {tareas.length > 0 && <div className="tareas">{tareas.map((t, i) => (
        <div key={i}><label><input type="checkbox" checked={!!t.ok} onChange={() => guardar({ tareas: tareas.map((x, j) => (j === i ? { ...x, ok: !x.ok } : x)) })} /><span>{t.t}</span></label>
          <button className="icono-btn" onClick={() => guardar({ tareas: tareas.filter((_, j) => j !== i) })} aria-label={`Quitar ${t.t}`}><X /></button></div>))}</div>}
      {r.status !== 'entregado' && !sinHablar && <div className="botones" style={{ marginTop: 12 }}><BotonHablar r={r} className="btn gris" /></div>}
      {r.status !== 'entregado' && <form className="con-boton nueva-tarea" onSubmit={sumarTarea}><input value={nueva} onChange={e => setNueva(e.target.value)} placeholder="Agregar tarea" aria-label="Agregar tarea" enterKeyHint="done" /><button className="btn gris" aria-label="Agregar" disabled={!nueva.trim()}><Plus /></button></form>}
    </section>
  );
}

// ── Cómo entró el auto y qué se le encontró ──
export function PanelRevision({ r, tel }) {
  const [hoja, setHoja] = useState('');
  const x = r.recepcion, h = hallazgos(r), revisados = Object.values(r.control || {}).filter(c => c.e).length;
  const cerrar = () => setHoja('');
  const faltan = h.map(textoHallazgo).filter(t => !(r.tareas || []).some(y => y.t === t));
  return (
    <section className="panel">
      <div className="titulo-panel"><h2>Cómo entró</h2><button className="enlace" onClick={() => setHoja('recepcion')}>{x ? 'Cambiar' : 'Anotar'}</button></div>
      {x ? <p>{[x.nafta && `Nafta: ${x.nafta.toLowerCase()}`, x.objetos?.length && `Trae ${x.objetos.join(', ').toLowerCase()}`, x.golpes && `Golpes: ${x.golpes}`].filter(Boolean).join('. ') || 'Sin novedades'}</p> : <p className="suave">Nafta, golpes y lo que trae el auto. Sale en la orden que firma el cliente.</p>}
      {r.firma ? <p className="firmado"><img src={r.firma.img} alt="Firma del cliente" /><span className="suave">Firmó el {fechaCorta(r.firma.fecha)}</span></p>
        : x && r.status !== 'entregado' && <button className="btn chico" style={{ marginTop: 10 }} onClick={() => setHoja('firma')}><PenLine />Que firme el cliente</button>}
      <div className="titulo-panel" style={{ marginTop: 18 }}><h2>Control del auto</h2><button className="enlace" onClick={() => setHoja('control')}>{revisados ? 'Cambiar' : 'Revisar'}</button></div>
      {!revisados ? <p className="suave">Repasá los {lista('controles').length} puntos y mandale el resultado al cliente.</p> : (
        <>
          {h.length ? <ul className="hallazgos">{h.map(y => <li key={y.punto}><Estado tipo={y.e === 'urgente' ? 'rojo' : 'ambar'}>{y.e === 'urgente' ? 'Urgente' : 'Pronto'}</Estado><span>{textoHallazgo(y)}</span></li>)}</ul> : <p>{revisados} puntos revisados, todo bien.</p>}
          <div className="botones" style={{ marginTop: 12 }}>
            {telefonoWhatsApp(tel) && <a className="btn chico" href={mensajeWhatsApp(tel, mensajeControl(r))} target="_blank" rel="noreferrer"><MessageCircle />Mandar al cliente</a>}
            {h.length > 0 && <button className="btn chico" onClick={() => ir('presupuesto', 'nuevo', `o:${r.id}`)}><FileText />Presupuestar</button>}
            {faltan.length > 0 && r.status !== 'entregado' && <Boton className="btn chico" alTocar={() => actualizarOrden(r.id, { tareas: [...(r.tareas || []), ...faltan.map(t => ({ t, ok: false }))] })} exito="Sumado a las tareas"><ListChecks />Pasar a tareas</Boton>}
          </div>
        </>
      )}
      <Hoja abierta={hoja === 'recepcion'} cerrar={cerrar} titulo="Cómo entró el auto"><FormRecepcion r={r} cerrar={cerrar} /></Hoja>
      <Hoja abierta={hoja === 'firma'} cerrar={cerrar} titulo="Firma del cliente"><FormFirma r={r} cerrar={cerrar} /></Hoja>
      <Hoja abierta={hoja === 'control'} cerrar={cerrar} titulo="Control del auto" ancha><FormControl r={r} cerrar={cerrar} /></Hoja>
    </section>
  );
}

function FormRecepcion({ r, cerrar }) {
  const [f, setF] = useState({ nafta: '', objetos: [], golpes: '', ...r.recepcion });
  return (
    <form className="formulario" onSubmit={async e => { e.preventDefault(); if (await hacer(() => actualizarOrden(r.id, { recepcion: f, ...(r.firma && JSON.stringify(f) !== JSON.stringify(r.recepcion) ? { firma: null } : {}) }), r.firma && JSON.stringify(f) !== JSON.stringify(r.recepcion) ? 'Guardado. Hay que volver a firmar' : 'Recepción guardada')) cerrar(); }}>
      <div className="campo"><span className="etiqueta">Nafta</span><div className="opciones" role="group" aria-label="Nafta">{NAFTA.map(n => <button type="button" key={n} aria-pressed={f.nafta === n} onClick={() => setF({ ...f, nafta: f.nafta === n ? '' : n })}>{n}</button>)}</div></div>
      <div className="campo"><span className="etiqueta">Qué trae</span><div className="opciones" role="group" aria-label="Qué trae">{[...new Set([...lista('objetos'), ...f.objetos])].map(o => <button type="button" key={o} aria-pressed={f.objetos.includes(o)} onClick={() => setF({ ...f, objetos: f.objetos.includes(o) ? f.objetos.filter(x => x !== o) : [...f.objetos, o] })}>{o}</button>)}</div></div>
      <Campo etiqueta="Golpes, rayones y otras cosas"><textarea value={f.golpes} onChange={e => setF({ ...f, golpes: e.target.value })} /></Campo>
      <button className="btn primario">Guardar</button>
    </form>
  );
}

function FormFirma({ r, cerrar }) {
  const lienzo = useRef(null), pad = useRef(null);
  const x = r.recepcion;
  useEffect(() => {
    let vivo = true;
    const c = lienzo.current;
    import('signature_pad').then(({ default: SignaturePad }) => {
      if (!vivo) return;
      // Tamaño fijo y chico: la firma viaja dentro de la orden.
      c.width = 600; c.height = Math.round(600 * c.offsetHeight / c.offsetWidth);
      c.getContext('2d').scale(600 / c.offsetWidth, 600 / c.offsetWidth);
      pad.current = new SignaturePad(c, { penColor: '#15181E', minWidth: 0.9, maxWidth: 2.4 });
    }).catch(() => avisar('No se pudo abrir la firma', 'error'));
    return () => { vivo = false; pad.current?.off(); };
  }, []);
  const guardar = async e => {
    e.preventDefault();
    if (!pad.current || pad.current.isEmpty()) { avisar('Falta la firma', 'error'); return; }
    if (await hacer(() => actualizarOrden(r.id, { firma: { img: lienzo.current.toDataURL('image/png'), fecha: hoyISO() } }), 'Firma guardada')) cerrar();
  };
  return (
    <form className="formulario" onSubmit={guardar}>
      <p>Dejo {r.vehicle || 'el vehículo'} en el taller{r.description ? ` para: ${r.description}` : ''}. {[x?.nafta && `Nafta: ${x.nafta.toLowerCase()}`, x?.objetos?.length && `Trae ${x.objetos.join(', ').toLowerCase()}`, x?.golpes && `Golpes: ${x.golpes}`].filter(Boolean).join('. ')}</p>
      <canvas ref={lienzo} className="firma-lienzo" aria-label="Firmar acá con el dedo" />
      <button className="btn primario">Guardar firma</button>
      <button type="button" className="enlace" onClick={() => pad.current?.clear()}>Borrar y firmar de nuevo</button>
    </form>
  );
}

function FormControl({ r, cerrar }) {
  const [c, setC] = useState(r.control || {});
  const poner = (p, x) => setC(a => ({ ...a, [p]: { e: '', nota: '', ...a[p], ...x } }));
  const puntos = [...new Set([...lista('controles'), ...Object.keys(c)])], sin = puntos.filter(p => !c[p]?.e);
  return (
    <form className="formulario" onSubmit={async e => { e.preventDefault(); if (await hacer(() => actualizarOrden(r.id, { control: c }), 'Control guardado')) cerrar(); }}>
      <div className="controles">{puntos.map(p => (
        <div key={p}><span>{p}</span><div className="tres" role="group" aria-label={p}>{RESULTADOS.map(x => <button type="button" key={x.id} className={x.id} aria-pressed={c[p]?.e === x.id} onClick={() => poner(p, { e: c[p]?.e === x.id ? '' : x.id })}>{x.titulo}</button>)}</div>
          {c[p]?.e && c[p].e !== 'bien' && <input value={c[p].nota} onChange={e => poner(p, { nota: e.target.value })} placeholder="Qué tiene" aria-label={`Qué tiene: ${p}`} />}</div>))}</div>
      {sin.length > 0 && <button type="button" className="btn gris" onClick={() => setC({ ...c, ...Object.fromEntries(sin.map(p => [p, { e: 'bien', nota: '' }])) })}>{sin.length === puntos.length ? 'Está todo bien' : 'El resto está bien'}</button>}
      <button className="btn primario">Guardar control</button>
    </form>
  );
}

// ── Entrega: un solo toque, con el próximo service ya sugerido ──
export function HojaEntrega({ r, ...p }) {
  return <Hoja {...p} titulo="Entregar auto"><FormEntrega r={r} cerrar={p.cerrar} /></Hoja>;
}
function FormEntrega({ r, cerrar }) {
  const v = vehiculoDe(r, useDato('vehicles'));
  const service = esService(r), cada = intervalo(useDato('config').tallerConfig);
  const [meses, setMeses] = useState(0);
  const [que, setQue] = useState('Service');
  const pendientes = (r.tareas || []).filter(t => !t.ok).length, saldo = saldoDe(r);
  const fecha = meses ? sumarMeses(hoyISO(), meses) : '';
  return (
    <form className="formulario" onSubmit={async e => { e.preventDefault(); if (await hacer(() => entregar(r.id, v && fecha ? { vehicleId: v.id, proximo: { fecha, que: que.trim() || 'Service' } } : v && service ? { vehicleId: v.id, proximo: null, avisado: '' } : null), 'Auto entregado')) cerrar(); }}>
      {pendientes > 0 && <div className="alerta">{pendientes === 1 ? 'Queda una tarea sin tildar' : `Quedan ${pendientes} tareas sin tildar`}.</div>}
      {saldo > 0 && <div className="alerta">Se va debiendo {plata(saldo)}.</div>}
      {v && <><div className="campo"><span className="etiqueta">Avisarme para el próximo service</span><div className="opciones" role="group" aria-label="Próximo service">{[[0, service ? 'Automático' : 'No'], [3, '3 meses'], [6, '6 meses'], [12, '1 año']].map(([n, t]) => <button type="button" key={n} aria-pressed={meses === n} onClick={() => setMeses(n)}>{t}</button>)}</div></div>
        {!meses && service && <p className="suave chica">Aparece en la agenda a los {cada.km.toLocaleString('es-AR')} km o {cada.meses === 12 ? 'al año' : `a los ${cada.meses} meses`}, lo que llegue primero.</p>}
        {meses > 0 && <Campo etiqueta="Qué le toca" ayuda={`Te lo recuerda la agenda antes del ${fechaCorta(fecha)}`}><input value={que} onChange={e => setQue(e.target.value)} /></Campo>}</>}
      <button className="btn primario">Entregar auto</button>
    </form>
  );
}
