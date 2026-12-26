import { lazy, Suspense, useEffect, useState } from 'react';
import { ArrowLeftRight, Check, ChevronLeft, History, LogOut, Play, ScanLine, Square, PackagePlus, UserRound, Wrench } from 'lucide-react';
import { elegirMecanico, ingresar, leer, ponerModo, useDato } from '../nucleo/almacen';
import { actualizarOrden, arrancarReloj, empezarAuto, pararReloj, quitarRepuesto, relojDe, usarRepuesto } from '../nucleo/acciones';
import { hayBluetooth } from '../nucleo/gatito';
import { abiertaDe, historialDe, horasTxt, minutosDe, vehiculoDe } from '../nucleo/proceso';
import { aFecha, codigoDe, descripcionVehiculo, formatearPatente, normalizarPatente } from '../nucleo/reglas';
import { useMecanicos } from '../ui/PanelesOrden';
import { BotonHablar } from '../ui/Hablar';
import Historial from '../ui/Historial';
import DelTaller from '../ui/DelTaller';
import Adjuntos from '../ui/Adjuntos';
import { Boton, Campo, Confirmar, Hoja, Patente, Vacio } from '../ui/piezas';
import { avisar, hacer } from '../ui/avisos';
import { ir, useRuta } from '../ui/ruta';

const Escaner = lazy(() => import('../ui/Escaner'));
// Si nadie toca la tablet, vuelve a preguntar quién es: así nadie anota con el nombre de otro.
const QUIETO = 10 * 60000;

// Pantalla del taller: botones grandes, sin caja. Los precios del historial se ven solo si se prende en Ajustes. Cada uno toca su nombre y sigue.
export default function Mecanico() {
  const yo = useDato('mecanico'), repairs = useDato('repairs'), nombres = useMecanicos();
  const { pantalla, id } = useRuta();
  const [leer1, setLeer1] = useState(null), [salida, setSalida] = useState(false), [placa, setPlaca] = useState('');
  const orden = pantalla === 'orden' && repairs.find(r => r.id === id && r.status !== 'entregado');

  useEffect(() => { if (hayBluetooth()) import('../nucleo/equipo').then(e => e.retomar()); }, []);
  useEffect(() => {
    let ultimo = Date.now();
    const toque = () => { ultimo = Date.now(); };
    const mirar = () => { if (Date.now() - ultimo > QUIETO && leer().mecanico) { setLeer1(null); setPlaca(''); elegirMecanico(''); ir('hoy'); } };
    const t = setInterval(mirar, 20000);
    window.addEventListener('pointerdown', toque); window.addEventListener('keydown', toque); window.addEventListener('input', toque); document.addEventListener('visibilitychange', mirar);
    return () => { clearInterval(t); window.removeEventListener('pointerdown', toque); window.removeEventListener('keydown', toque); window.removeEventListener('input', toque); document.removeEventListener('visibilitychange', mirar); };
  }, []);

  const porPatente = () => setLeer1({ alPatente: p => {
    const r = abiertaDe(p, leer().repairs);
    if (r) ir('orden', r.id); else setPlaca(normalizarPatente(p));
  } });
  const porCodigo = orden && (() => setLeer1({ alCodigo: c => {
    const p = codigoDe(leer().inventory, c);
    if (!p) { avisar('Ese repuesto no está cargado en el stock', 'error'); return; }
    hacer(() => usarRepuesto(orden.id, p), `${p.name}: sumado al auto`);
  } }));
  const quien = nombres.includes(yo) ? yo : '';

  return (
    <div className="mec">
      <header className="mec-cabeza">
        {quien && orden && <button className="icono-btn" onClick={() => ir('hoy')} aria-label="Volver a los autos"><ChevronLeft /></button>}
        {quien ? <button className="mec-yo" onClick={() => { elegirMecanico(''); ir('hoy'); }}><UserRound /><b>{quien}</b><span><ArrowLeftRight />Cambiar</span></button> : <h1>¿Quién sos?</h1>}
        {quien && <button className="btn" onClick={porPatente}><ScanLine />Escanear auto</button>}
        {!quien && <button className="btn" onClick={() => (leer().config.tallerConfig?.mecanicoClave ? setSalida(true) : ponerModo(''))}><LogOut />Salir del modo mecánico</button>}
      </header>
      {!quien ? <Quienes nombres={nombres} repairs={repairs} /> : orden ? <Auto key={orden.id} r={orden} yo={quien} escanear={porCodigo} /> : <Autos repairs={repairs} yo={quien} />}
      <Suspense fallback={null}>{leer1 && <Escaner cerrar={() => setLeer1(null)} contexto={leer1} />}</Suspense>
      <Hoja abierta={!!placa} cerrar={() => setPlaca('')} titulo="Este auto"><Empezar key={placa} placa={placa} yo={quien} cerrar={() => setPlaca('')} /></Hoja>
      <Hoja abierta={salida} cerrar={() => setSalida(false)} titulo="Salir del modo mecánico"><FormSalida /></Hoja>
    </div>
  );
}

function Quienes({ nombres, repairs }) {
  return (
    <>
      <div className="mec-quienes">{nombres.map(n => {
        const r = repairs.find(x => x.status !== 'entregado' && relojDe(x, n));
        return <button key={n} onClick={() => elegirMecanico(n)}><i aria-hidden>{n.charAt(0).toUpperCase()}</i><b>{n}</b><span className={r ? 'andando' : ''}>{r ? `Con ${r.vehicle || 'un auto'}` : 'Sin reloj andando'}</span></button>;
      })}</div>
      <p className="suave">Los nombres se cargan en Ajustes, Mecánicos.</p>
    </>
  );
}

// Se escaneó un auto sin orden abierta: qué se le hizo antes y un solo botón para arrancar.
function Empezar({ placa, yo, cerrar }) {
  const precios = !!useDato('config').tallerConfig?.mecanicoPrecios;
  const repairs = useDato('repairs'), vehicles = useDato('vehicles');
  const v = vehicles.find(x => normalizarPatente(x.plate) === placa), hechas = placa ? historialDe(v || { plate: placa }, repairs, vehicles) : [];
  const nombre = (v && descripcionVehiculo(v)) || hechas[0]?.vehicle || '', [texto, setTexto] = useState(nombre), [ver, setVer] = useState(false);
  return (
    <form className="formulario" onSubmit={e => e.preventDefault()}>
      <div className="mec-titulo"><h2>{nombre || 'Primera vez en el taller'}</h2><Patente p={formatearPatente(placa)} grande /></div>
      {!v && !nombre && <Campo etiqueta="¿Qué auto es?" ayuda="Si no sabés, dejalo vacío."><input value={texto} onChange={e => setTexto(e.target.value)} placeholder="Ford Ranger 2020" autoComplete="off" /></Campo>}
      <Boton className="btn primario grande" alTocar={async () => { const id = await empezarAuto(placa, texto, yo); cerrar(); ir('orden', id); }} exito="Listo, arrancaste"><Play />Empezar a trabajar</Boton>
      {hechas.length > 0 && <button type="button" className="btn" aria-expanded={ver} onClick={() => setVer(!ver)}><History />{ver ? 'Ocultar historial' : `Ver historial (${hechas.length})`}</button>}
      {ver && <Historial hechas={hechas} precios={precios} />}
    </form>
  );
}

function FormSalida() {
  const usuarios = useDato('config').tallerUsers || [], sesion = useDato('sesion');
  const [u, setU] = useState(sesion.username || usuarios[0]?.username || ''), [clave, setClave] = useState(''), [mal, setMal] = useState('');
  return (
    <form className="formulario" onSubmit={async e => { e.preventDefault(); if (await ingresar(u, clave)) ponerModo(''); else setMal('Esa contraseña no es'); }}>
      <Campo etiqueta="Usuario"><select value={u} onChange={e => setU(e.target.value)}>{usuarios.map(x => <option key={x.id} value={x.username}>{x.name}</option>)}</select></Campo>
      <Campo etiqueta="Contraseña" error={mal}><input type="password" value={clave} onChange={e => { setMal(''); setClave(e.target.value); }} autoComplete="current-password" required /></Campo>
      <button className="btn primario">Salir</button>
    </form>
  );
}

function Autos({ repairs, yo }) {
  const viejo = (a, b) => aFecha(a.date) - aFecha(b.date);
  const abiertas = repairs.filter(r => ['pendiente', 'en_proceso'].includes(r.status)).sort(viejo);
  const mio = r => r.mecanico === yo || relojDe(r, yo);
  const mios = abiertas.filter(mio).sort((a, b) => !!relojDe(b, yo) - !!relojDe(a, yo) || (b.status === 'en_proceso') - (a.status === 'en_proceso') || viejo(a, b));
  const libres = abiertas.filter(r => !r.mecanico && !mio(r)), otros = abiertas.filter(r => r.mecanico && !mio(r));
  return (
    <>
      <div className="mec-hablar"><BotonHablar ordenes={[...mios, ...libres, ...otros]} className="btn primario grande" /></div>
      <h2>Mis autos</h2>
      {mios.length ? <div className="mec-autos">{mios.map(r => <Tarjeta key={r.id} r={r} yo={yo} />)}</div> : <Vacio icono={Wrench} titulo="No tenés autos asignados">{libres.length > 0 && <p>Agarrá uno de los que están libres.</p>}</Vacio>}
      {libres.length > 0 && <><h2>Libres</h2><div className="mec-autos">{libres.map(r => <Tarjeta key={r.id} r={r} yo={yo} />)}</div></>}
      {otros.length > 0 && <><h2>De los demás</h2><div className="mec-autos">{otros.map(r => <Tarjeta key={r.id} r={r} yo={yo} />)}</div></>}
    </>
  );
}

function useLatido(andando) {
  const [, latido] = useState(0);
  useEffect(() => { if (!andando) return undefined; const t = setInterval(() => latido(n => n + 1), 30000); return () => clearInterval(t); }, [andando]);
}

function Reloj({ r, yo, grande }) {
  const andando = relojDe(r, yo), min = minutosDe({ tiempos: (r.tiempos || []).filter(t => t.quien === yo) });
  useLatido(!!andando);
  return <Boton className={`btn ${grande ? 'grande' : ''} ${andando ? 'andando' : grande ? 'primario' : ''}`} alTocar={() => (andando ? pararReloj(r.id, yo) : arrancarReloj(r.id, yo))} exito={andando ? 'Reloj parado' : `Arrancaste con ${r.vehicle || 'el auto'}`}>{andando ? <Square /> : <Play />}{andando ? `Parar, ${horasTxt(min)}` : min >= 1 ? `Seguir, ${horasTxt(min)}` : 'Arrancar'}</Boton>;
}

function Tarjeta({ r, yo }) {
  const tareas = r.tareas || [], ajeno = r.mecanico && r.mecanico !== yo;
  return (
    <article className={`mec-auto ${relojDe(r, yo) ? 'andando' : ''}`}>
      <button className="abrir" onClick={() => ir('orden', r.id)}>
        <span className="arriba"><b>{r.vehicle || 'Vehículo sin datos'}</b><Patente p={r.plate} /></span>
        {r.description && <span className="recorte-2">{r.description}</span>}
        {(ajeno || tareas.length > 0) && <small>{[ajeno && `Lo tiene ${r.mecanico}`, tareas.length > 0 && `${tareas.filter(t => t.ok).length} de ${tareas.length} tareas`].filter(Boolean).join(', ')}</small>}
      </button>
      {!ajeno && <Reloj r={r} yo={yo} />}
    </article>
  );
}

function Auto({ r, yo, escanear }) {
  const precios = !!useDato('config').tallerConfig?.mecanicoPrecios;
  const [fin, setFin] = useState(false), [quitar, setQuitar] = useState(null);
  const repairs = useDato('repairs'), vehicles = useDato('vehicles');
  const ficha = vehiculoDe(r, vehicles) || (r.plate ? { plate: r.plate } : null), antes = ficha ? historialDe(ficha, repairs, vehicles).filter(x => x.id !== r.id) : [];
  const tareas = r.tareas || [], quedan = tareas.filter(t => !t.ok).length;
  const listo = () => actualizarOrden(r.id, { status: 'listo', ...(r.mecanico ? {} : { mecanico: yo }) });
  const tildar = i => hacer(() => actualizarOrden(r.id, { tareas: tareas.map((x, j) => (j === i ? { ...x, ok: !x.ok } : x)) }));
  return (
    <>
      <div className="mec-titulo"><h1>{r.vehicle || 'Vehículo sin datos'}</h1><Patente p={r.plate} grande /></div>
      <div className="mec-acciones">
        {r.status !== 'listo' && <Reloj r={r} yo={yo} grande />}
        <BotonHablar r={r} className="btn grande" />
        <button className="btn grande" onClick={escanear}><PackagePlus />Usé un repuesto</button>
        {r.status === 'listo' ? <Boton className="btn grande" alTocar={() => actualizarOrden(r.id, { status: 'en_proceso' })} exito="Vuelve a estar en curso">Falta algo, seguir</Boton>
          : quedan ? <button className="btn grande" onClick={() => setFin(true)}><Check />Terminado</button>
            : <Boton className="btn grande" alTocar={listo} exito="Auto terminado" luego={() => ir('hoy')}><Check />Terminado</Boton>}
      </div>
      <div className="mec-dos">
        <div className="pila">
          <section className="panel mec-trabajo">
            <h2>Qué hay que hacer</h2>
            {r.description ? <p>{r.description}</p> : !tareas.length && <p className="suave">La orden no tiene detalle.</p>}
            {r.notes && <p className="nota-caja">{r.notes}</p>}
            {tareas.length > 0 && <div className="tareas">{tareas.map((t, i) => <div key={i}><label><input type="checkbox" checked={!!t.ok} onChange={() => tildar(i)} /><span>{t.t}</span></label></div>)}</div>}
          </section>
          <DelTaller r={r} />
          {antes.length > 0 && <section className="panel"><h2>Qué se le hizo antes</h2><Historial hechas={antes} precios={precios} /></section>}
        </div>
        <div className="pila">
          <Adjuntos id={r.id} titulo="Fotos" />
          {r.partsUsed?.length > 0 && <section className="panel"><h2>Repuestos de este auto</h2><div className="renglones mec-repuestos">{r.partsUsed.map((p, i) => <div key={i}><span>{p.name}{Number(p.qty) !== 1 && `, ${p.qty}`}</span>{p.id && <button className="btn chico" onClick={() => setQuitar(p)} aria-label={`Quitar ${p.name}`}>Quitar</button>}</div>)}</div></section>}
        </div>
      </div>
      <Confirmar abierta={!!quitar} cerrar={() => setQuitar(null)} titulo={`¿Quitar ${quitar?.name || ''}?`} texto="Se saca uno de este auto y vuelve al stock." boton="Quitar repuesto" accion={() => quitarRepuesto(r.id, quitar.id)} exito="Repuesto quitado" luego={() => setQuitar(null)} />
      <Confirmar abierta={fin} cerrar={() => setFin(false)} titulo="¿El auto está terminado?" texto={quedan === 1 ? 'Queda una tarea sin tildar.' : `Quedan ${quedan} tareas sin tildar.`} boton="Sí, terminado" clase="primario" accion={listo} exito="Auto terminado" luego={() => ir('hoy')} />
    </>
  );
}
