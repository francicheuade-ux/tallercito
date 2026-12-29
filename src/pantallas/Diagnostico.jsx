import { useState } from 'react';
import { Bluetooth, BookOpen, Car, ChevronRight, ExternalLink, Plus, Trash2 } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { borrar, guardarDiagrama } from '../nucleo/acciones';
import { buscar } from '../nucleo/reglas';
import { buscarCodigos, casosDe, explicar, leerCodigo } from '../nucleo/diagnostico';
import { LUGARES, cargado, nombreModelo, repetidas } from '../nucleo/modelos';
import { sintomaDe } from '../nucleo/sintomas';
import { vehiculoDe } from '../nucleo/proceso';
import AyudaAuto from '../ui/AyudaAuto';
import HojaModelo from '../ui/HojaModelo';
import HojaLector from '../ui/HojaLector';
import { HojaSintoma, ListaSintomas } from '../ui/Sintomas';
import { Buscador, Cabecera, Campo, Confirmar, Hoja, Pestanas, Vacio } from '../ui/piezas';
import Adjuntos from '../ui/Adjuntos';
import { DetalleCodigo } from '../ui/PanelDiagnostico';
import { ESQUEMAS, Esquema } from '../ui/Esquemas';
import { hacer, avisar } from '../ui/avisos';
import { reemplazar } from '../ui/ruta';

export default function Diagnostico({ vista }) {
  const actual = ['sintomas', 'modelos', 'esquemas', 'biblioteca'].includes(vista) ? vista : 'codigos';
  return (
    <div className="angosta">
      <Cabecera titulo="Diagnóstico" />
      <Pestanas etiqueta="Ver" valor={actual} cambiar={v => reemplazar('diagnostico', v === 'codigos' ? '' : v)} opciones={[{ id: 'codigos', titulo: 'Códigos' }, { id: 'sintomas', titulo: 'Síntomas' }, { id: 'modelos', titulo: 'Modelos' }, { id: 'esquemas', titulo: 'Cómo medir' }, { id: 'biblioteca', titulo: 'Mis diagramas' }]} />
      {actual === 'codigos' ? <Codigos inicial={leerCodigo(vista)} /> : actual === 'sintomas' ? <Sintomas /> : actual === 'modelos' ? <Modelos /> : actual === 'esquemas' ? <Lista /> : <Biblioteca />}
    </div>
  );
}

function Codigos({ inicial }) {
  const repairs = useDato('repairs');
  const [q, setQ] = useState(inicial);
  const [ver, setVer] = useState('');
  const [leer, setLeer] = useState(false);
  const uno = leerCodigo(q), lista = q.trim() && !uno ? buscarCodigos(q) : [];
  const usados = [...new Set(repairs.flatMap(r => (r.fallas || []).map(f => f.codigo)))];
  const fila = k => { const n = casosDe(k.codigo, repairs).length; return <button className="fila" key={k.codigo} onClick={() => setVer(k.codigo)}><span className="codigo">{k.codigo}</span><span className="medio"><span className="t">{k.titulo}</span>{n > 0 && <span className="d">{n === 1 ? 'Lo tuviste 1 vez' : `Lo tuviste ${n} veces`}</span>}</span><ChevronRight aria-hidden /></button>; };
  return (
    <>
      <Buscador valor={q} cambiar={setQ} placeholder="Código o síntoma: P0301, lambda, turbo" />
      {!q.trim() && <button className="btn" style={{ marginBottom: 12 }} onClick={() => setLeer(true)}><Bluetooth />Leer del auto con el adaptador</button>}
      <HojaLector abierta={leer} cerrar={() => setLeer(false)} />
      {uno ? <section className="panel"><span className="codigo grande">{uno}</span><DetalleCodigo key={uno} codigo={uno} /></section>
        : lista.length ? <div className="lista">{lista.slice(0, 40).map(fila)}</div>
          : q.trim() ? <Vacio titulo="Nada coincide">Un código es una letra y cuatro números, como P0301.</Vacio>
            : usados.length ? <><h2 className="grupo-titulo">Los que ya tuviste en el taller</h2><div className="lista">{usados.map(c => buscarCodigos(c)[0]).map(fila)}</div></>
              : <Vacio icono={BookOpen} titulo="Escribí el código que tiró el escáner"><p>Te dice qué significa, qué mirar primero y cómo medirlo. Si lo anotás en la orden, queda guardado qué era.</p></Vacio>}
      <Hoja abierta={!!ver} cerrar={() => setVer('')} titulo={ver} ancha>{ver && <DetalleCodigo codigo={ver} />}</Hoja>
    </>
  );
}

function Sintomas() {
  const [id, setId] = useState('');
  return <><ListaSintomas elegir={setId} /><HojaSintoma key={id} inicial={id} abierta={!!id} cerrar={() => setId('')} /></>;
}

function Modelos() {
  const modelos = useDato('modelos'), repairs = useDato('repairs'), vehicles = useDato('vehicles');
  const [q, setQ] = useState('');
  const [hoja, setHoja] = useState('');
  const [auto, setAuto] = useState(null);
  const autos = [...new Map(vehicles.filter(v => v.make && v.model && buscar(q, `${v.make} ${v.model} ${v.year}`)).map(v => [`${v.make} ${v.model} ${v.year || ''}`.toLowerCase().replace(/\s+/g, ' ').trim(), v])).entries()].sort(([a], [b]) => a.localeCompare(b, 'es')).slice(0, 40);
  const lista = modelos.filter(m => buscar(q, `${m.marca} ${m.modelo}`)).sort((a, b) => nombreModelo(a).localeCompare(nombreModelo(b), 'es'));
  const comunes = repetidas(repairs, r => vehiculoDe(r, vehicles)).slice(0, 8);
  return (
    <>
      {(modelos.length > 0 || autos.length > 0 || q) && <div className="con-boton buscar-y-sumar"><Buscador valor={q} cambiar={setQ} placeholder="Marca o modelo" /><button className="btn primario" onClick={() => setHoja('nuevo')}><Plus />Agregar</button></div>}
      {autos.length > 0 && <><h2 className="grupo-titulo">Autos del taller</h2><div className="lista">{autos.map(([k, v]) => <button className="fila" key={k} onClick={() => setAuto(v)}><span className="ico azul"><Car /></span><span className="medio"><span className="t">{[v.make, v.model, v.year].filter(Boolean).join(' ')}</span><span className="d">Diagramas, fallas y manuales</span></span><ChevronRight aria-hidden /></button>)}</div><h2 className="grupo-titulo">Fichas del taller</h2></>}
      <AyudaAuto v={auto} abierta={!!auto} cerrar={() => setAuto(null)} />
      {lista.length ? <div className="lista">{lista.map(m => <button className="fila" key={m.id} onClick={() => setHoja(m.id)}><span className="ico"><Car /></span><span className="medio"><span className="t">{nombreModelo(m)}</span><span className="d">{cargado(m)} de {LUGARES.length} ubicaciones{Object.values(m.ficha || {}).some(Boolean) ? ', con ficha técnica' : ''}</span></span><ChevronRight aria-hidden /></button>)}</div>
        : modelos.length ? <Vacio titulo="Nada coincide con la búsqueda" />
          : <Vacio icono={Car} titulo="Todavía no cargaste ningún modelo"><p>Anotá una vez dónde está la ficha OBD2, los fusibles o qué aceite lleva, y le queda a todo el taller.</p><button className="btn primario" onClick={() => setHoja('nuevo')}><Plus />Agregar un modelo</button></Vacio>}
      {comunes.length > 0 && !q && <><h2 className="grupo-titulo">Lo que más se repite</h2><div className="lista">{comunes.map(c => <div className="fila" key={c.id}><span className="medio"><span className="t">{c.make} {c.model}: {sintomaDe(c.clave)?.titulo || `${c.clave} (${explicar(c.clave).titulo})`}</span>{c.soluciones.length > 0 && <span className="d">Era: {[...new Set(c.soluciones)].join('; ')}</span>}</span><span className="fin">{c.autos} autos</span></div>)}</div></>}
      <HojaModelo key={hoja} id={hoja === 'nuevo' ? '' : hoja} abierta={!!hoja} cerrar={() => setHoja('')} />
    </>
  );
}

function Lista() {
  const [ver, setVer] = useState('');
  const e = ESQUEMAS.find(x => x.id === ver);
  return (
    <>
      <div className="esquemas">{ESQUEMAS.map(x => <button key={x.id} onClick={() => setVer(x.id)}><span className="dibujo"><x.Dibujo /></span><b>{x.titulo}</b><span className="suave chica">{x.de}</span></button>)}</div>
      <Hoja abierta={!!e} cerrar={() => setVer('')} titulo={e?.titulo || ''} ancha>{e && <Esquema id={e.id} />}</Hoja>
    </>
  );
}

const SISTEMAS = ['Motor', 'Eléctrico', 'Frenos', 'Caja', 'Aire acondicionado', 'Suspensión', 'Otro'];
const autoTxt = d => [d.marca, d.modelo, d.anios].filter(Boolean).join(' ') || 'Cualquier auto';

function Biblioteca() {
  const diagramas = useDato('diagramas');
  const [q, setQ] = useState('');
  const [hoja, setHoja] = useState('');
  const d = diagramas.find(x => x.id === hoja);
  const lista = diagramas.filter(x => buscar(q, x.titulo, x.marca, x.modelo, x.sistema, x.notas)).sort((a, b) => autoTxt(a).localeCompare(autoTxt(b), 'es'));
  return (
    <>
      {diagramas.length > 0 && <div className="con-boton buscar-y-sumar"><Buscador valor={q} cambiar={setQ} placeholder="Marca, modelo o sistema" /><button className="btn primario" onClick={() => setHoja('nuevo')}><Plus />Agregar</button></div>}
      {lista.length ? <div className="lista">{lista.map(x => <button className="fila" key={x.id} onClick={() => setHoja(x.id)}><span className="ico"><BookOpen /></span><span className="medio"><span className="t">{x.titulo}</span><span className="d">{[autoTxt(x), x.sistema].filter(Boolean).join(', ')}</span></span><ChevronRight aria-hidden /></button>)}</div>
        : diagramas.length ? <Vacio titulo="Nada coincide con la búsqueda" />
          : <Vacio icono={BookOpen} titulo="Guardá acá tus diagramas"><p>Una foto del manual, un PDF o un enlace. Al abrir la orden de un auto de ese modelo, te aparecen solos.</p><button className="btn primario" onClick={() => setHoja('nuevo')}><Plus />Agregar un diagrama</button></Vacio>}
      <Hoja abierta={!!hoja} cerrar={() => setHoja('')} titulo={d?.titulo || 'Nuevo diagrama'} ancha>{hoja && <Diagrama key={hoja} d={d} abrir={setHoja} cerrar={() => setHoja('')} />}</Hoja>
    </>
  );
}

const enlaceValido = t => { try { return ['https:', 'http:'].includes(new URL(t).protocol); } catch { return false; } };

function Diagrama({ d, abrir, cerrar }) {
  const vehicles = useDato('vehicles');
  const [editar, setEditar] = useState(!d);
  const [borrando, setBorrando] = useState(false);
  const [f, setF] = useState({ titulo: '', marca: '', modelo: '', anios: '', sistema: 'Eléctrico', enlace: '', notas: '', ...(d && Object.fromEntries(['titulo', 'marca', 'modelo', 'anios', 'sistema', 'enlace', 'notas'].map(k => [k, d[k] || '']))) });
  const campo = (k, extra) => <input value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} {...extra} />;
  const unicos = k => [...new Set(vehicles.map(v => (v[k] || '').trim()).filter(Boolean))].sort();
  if (d && !editar) return (
    <div className="formulario">
      <p className="suave">{[autoTxt(d), d.sistema].filter(Boolean).join(', ')}</p>
      {d.notas && <p className="nota-caja">{d.notas}</p>}
      {enlaceValido(d.enlace) && <a className="btn" href={d.enlace} target="_blank" rel="noreferrer"><ExternalLink />Abrir enlace</a>}
      <Adjuntos id={d.id} titulo="Fotos y PDF" pdf pegar />
      <button className="btn" onClick={() => setEditar(true)}>Editar datos</button>
      <button className="enlace rojo" onClick={() => setBorrando(true)}><Trash2 />Borrar diagrama</button>
      <Confirmar abierta={borrando} cerrar={() => setBorrando(false)} titulo="¿Borrar este diagrama?" texto="Se borra para siempre." boton="Borrar" accion={() => borrar('diagramas', d.id)} exito="Diagrama borrado" luego={cerrar} />
    </div>
  );
  const enviar = async e => {
    e.preventDefault();
    const datos = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim()]));
    if (datos.enlace && !enlaceValido(datos.enlace)) { avisar('El enlace tiene que empezar con https://', 'error'); return; }
    const id = await hacer(() => guardarDiagrama({ ...(d ? { id: d.id } : {}), ...datos }), 'Diagrama guardado');
    if (id) { setEditar(false); abrir(d?.id || id); }
  };
  return (
    <form className="formulario" onSubmit={enviar}>
      <Campo etiqueta="Qué es">{campo('titulo', { required: true, pattern: '.*\\S.*', placeholder: 'Fusiblera del motor', 'data-foco': true })}</Campo>
      <div className="trio"><Campo etiqueta="Marca">{campo('marca', { list: 'marcas' })}</Campo><Campo etiqueta="Modelo">{campo('modelo', { list: 'modelos' })}</Campo><Campo etiqueta="Años">{campo('anios', { placeholder: '2016-22' })}</Campo></div>
      <datalist id="marcas">{unicos('make').map(x => <option key={x} value={x} />)}</datalist><datalist id="modelos">{unicos('model').map(x => <option key={x} value={x} />)}</datalist>
      <div className="opciones" role="group" aria-label="Sistema">{SISTEMAS.map(s => <button type="button" key={s} aria-pressed={f.sistema === s} onClick={() => setF({ ...f, sistema: s })}>{s}</button>)}</div>
      <Campo etiqueta="Enlace" ayuda="Para manuales grandes: guardalo en Google Drive y pegá el enlace.">{campo('enlace', { type: 'url', placeholder: 'https://' })}</Campo>
      <Campo etiqueta="Notas"><textarea value={f.notas} onChange={e => setF({ ...f, notas: e.target.value })} /></Campo>
      <button className="btn primario">{d ? 'Guardar' : 'Guardar y subir fotos o PDF'}</button>
    </form>
  );
}
