import { useState } from 'react';
import { Bluetooth, BookOpen, ChevronRight, FileText, Globe, ListChecks, MapPin, MessageCircle, Plus, Play, Printer, Search, Sparkles, Stethoscope, Trash2 } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { actualizarOrden } from '../nucleo/acciones';
import { buscarEnWeb, casosDe, diagramasPara, explicar, leerCodigo } from '../nucleo/diagnostico';
import { fechaCorta, mensajeWhatsApp, telefonoWhatsApp } from '../nucleo/reglas';
import { vehiculoDe } from '../nucleo/proceso';
import { cargado, mismoModelo, modeloDe, repetidas, vueltas } from '../nucleo/modelos';
import { sintomaDe } from '../nucleo/sintomas';
import { hayInforme, mensajeInforme, partesInforme } from '../nucleo/informe';
import { imprimirInforme } from '../nucleo/imprimir';
import { fichaObd, imagenes, videos } from '../nucleo/fuentes';
import AyudaAuto from './AyudaAuto';
import HojaInvestigar from './Investigar';
import { useServidor } from '../nucleo/servidor';
import HojaModelo from './HojaModelo';
import HojaLector from './HojaLector';
import { HojaSintoma } from './Sintomas';
import { Boton, Campo, Hoja } from './piezas';
import { ESQUEMAS, Esquema } from './Esquemas';
import { avisar, hacer } from './avisos';
import { ir } from './ruta';

// ── Los códigos que tiró el escáner, dentro de la orden ──
const nombreClave = k => sintomaDe(k)?.titulo || `${k} (${explicar(k).titulo})`;

export function PanelDiagnostico({ r, tel }) {
  const vehicles = useDato('vehicles'), diagramas = useDato('diagramas'), repairs = useDato('repairs'), modelos = useDato('modelos');
  const [hoja, setHoja] = useState('');
  const v = vehiculoDe(r, vehicles), auto = v?.model ? v : r.vehicle ? { make: '', model: r.vehicle.replace(/\s(19|20)\d\d$/, ''), year: r.vehicle.match(/\s((?:19|20)\d\d)$/)?.[1] || '' } : null, obd = auto && fichaObd(auto), modelo = modeloDe(modelos, v), cerrar = () => setHoja('');
  const volvio = v ? vueltas(r, repairs, x => vehiculoDe(x, vehicles)?.id === v.id) : [];
  const mias = [...(r.fallas || []).map(f => f.codigo), ...(r.sintomas || []).map(s => s.id)];
  const comunes = v ? repetidas(repairs, x => vehiculoDe(x, vehicles)).filter(f => mismoModelo(f, v) && mias.includes(f.clave)) : [];
  const { asistente } = useServidor();
  const [nuevo, setNuevo] = useState('');
  const [abierta, setAbierta] = useState('');
  const fallas = r.fallas || [], mios = diagramasPara(diagramas, v), f = fallas.find(x => x.codigo === abierta);
  const sumar = async e => {
    e.preventDefault();
    const cs = nuevo.split(/[,;]+|\s+(?=[pcbuPCBU][0-3oO])/).filter(t => t.trim()), leidos = cs.map(leerCodigo);
    if (!cs.length) return;
    if (leidos.includes('')) { avisar('Un código es una letra y cuatro números, como P0301', 'error'); return; }
    if (await anotar(leidos)) setNuevo('');
  };
  const anotar = async leidos => {
    const faltan = [...new Set(leidos)].filter(c => !fallas.some(x => x.codigo === c));
    if (faltan.length && !(await hacer(() => actualizarOrden(r.id, { fallas: [...fallas, ...faltan.map(codigo => ({ codigo, solucion: '' }))] }), faltan.length === 1 ? 'Código anotado' : 'Códigos anotados'))) return false;
    return true;
  };
  return (
    <section className="panel">
      <div className="titulo-panel"><h2>Diagnóstico</h2>{mios.length > 0 && <button className="enlace" onClick={() => ir('diagnostico', 'biblioteca')}><BookOpen />{mios.length === 1 ? '1 diagrama' : `${mios.length} diagramas`}</button>}</div>
      {auto && <button className="ayuda-auto" onClick={() => setHoja('ayuda')}><Globe aria-hidden /><span className="medio"><b>Diagramas, fallas y manuales</b><span>{modelo?.lugares?.obd?.texto || obd?.donde ? `Ficha OBD2: ${(t => t.charAt(0).toLowerCase() + t.slice(1))(modelo?.lugares?.obd?.texto || obd.donde)}` : 'Lo que ya hay sobre este modelo'}</span></span><ChevronRight aria-hidden /></button>}
      {fallas.length > 0 && <div className="lista" style={{ marginBottom: 12 }}>{fallas.map(x => <button className="fila" key={x.codigo} onClick={() => setAbierta(x.codigo)}><span className="codigo">{x.codigo}</span><span className="medio"><span className="t">{explicar(x.codigo).titulo}</span>{x.solucion && <span className="d positivo">Era: {x.solucion}</span>}</span><ChevronRight aria-hidden /></button>)}</div>}
      <form className="con-boton nueva-tarea" onSubmit={sumar}><input value={nuevo} onChange={e => setNuevo(e.target.value)} placeholder="Código del escáner, como P0301" aria-label="Código de falla" autoCapitalize="characters" autoComplete="off" spellCheck={false} enterKeyHint="done" /><button className="btn gris" aria-label="Agregar código" disabled={!nuevo.trim()}><Plus /></button></form>
      {(r.sintomas || []).length > 0 && <ul className="sintomas-lista">{r.sintomas.map(s => <li key={s.id}><span><b>{sintomaDe(s.id)?.titulo}</b>{s.resultado}</span><button className="icono-btn" onClick={() => hacer(() => actualizarOrden(r.id, { sintomas: r.sintomas.filter(x => x.id !== s.id) }), 'Quitado')} aria-label={`Quitar ${sintomaDe(s.id)?.titulo}`}><Trash2 /></button></li>)}</ul>}
      {volvio.map(x => <button key={x.r.id} className="alerta repite" onClick={() => ir('orden', x.r.id)}><span>Este auto ya vino por lo mismo el {fechaCorta(x.r.date)}: {x.por.map(nombreClave).join('; ')}.</span><ChevronRight aria-hidden /></button>)}
      {comunes.map(c => <p key={c.id} className="nota-caja repite-modelo">Pasó en {c.autos} {c.make} {c.model} del taller: {nombreClave(c.clave)}.{c.soluciones.length > 0 && ` Era: ${[...new Set(c.soluciones)].join('; ')}.`}</p>)}
      <div className="botones herramientas-diag">
        {auto && (asistente || r.investigacion) && <button className="btn chico" onClick={() => setHoja('investigar')}><Sparkles />{r.investigacion ? 'Lo investigado' : 'Investigar'}</button>}
        <button className="btn chico" onClick={() => setHoja('sintoma')}><Stethoscope />Por síntoma</button>
        <button className="btn chico" onClick={() => setHoja('leer')}><Bluetooth />Leer del auto</button>
        {v && <button className="btn chico" onClick={() => setHoja('modelo')}><MapPin />{modelo && cargado(modelo) ? 'Dónde está y ficha' : 'Dónde está'}</button>}
        {hayInforme(r) && <button className="btn chico" onClick={() => setHoja('informe')}><FileText />Informe</button>}
      </div>
      <AyudaAuto v={auto} abierta={hoja === 'ayuda'} cerrar={cerrar} />
      <HojaSintoma r={r} v={auto} abierta={hoja === 'sintoma'} cerrar={cerrar} />
      <HojaLector abierta={hoja === 'leer'} cerrar={cerrar} alLeer={anotar} />
      {auto && <HojaInvestigar r={r} auto={auto} abierta={hoja === 'investigar'} cerrar={cerrar} />}
      <HojaModelo v={v} abierta={hoja === 'modelo'} cerrar={cerrar} />
      <Hoja abierta={hoja === 'informe'} cerrar={cerrar} titulo="Informe para el cliente" ancha>{hoja === 'informe' && <Informe r={r} tel={tel} />}</Hoja>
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
        <a className="btn chico" href={videos(auto, codigo, 'solución')} target="_blank" rel="noreferrer"><Play />Videos</a>
        {auto && <a className="btn chico" href={imagenes('diagrama eléctrico', auto, codigo)} target="_blank" rel="noreferrer"><BookOpen />Diagramas</a>}
      </div>
    </div>
  );
}

function Informe({ r, tel }) {
  const taller = useDato('config').tallerConfig || {};
  return (
    <div className="formulario">
      {partesInforme(r).map(([t, l]) => <div key={t}><h3 className="grupo-titulo">{t}</h3><ul className="medir">{l.map(x => <li key={x}>{x}</li>)}</ul></div>)}
      <div className="botones">
        {telefonoWhatsApp(tel) && <a className="btn primario" href={mensajeWhatsApp(tel, mensajeInforme(r))} target="_blank" rel="noreferrer"><MessageCircle />Mandar por WhatsApp</a>}
        <button className="btn" onClick={() => imprimirInforme(r, taller) || avisar('El navegador bloqueó la ventana. Permití las ventanas emergentes.', 'error')}><Printer />Imprimir o PDF</button>
      </div>
    </div>
  );
}
