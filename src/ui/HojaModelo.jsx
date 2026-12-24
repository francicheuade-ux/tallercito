import { useState } from 'react';
import { ChevronRight, ExternalLink, MapPin, Pencil } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { guardarModelo } from '../nucleo/acciones';
import { FICHA, LUGARES, modeloDe, nombreModelo, paginaObd } from '../nucleo/modelos';
import { Campo, Hoja, Pestanas } from './piezas';
import Adjuntos from './Adjuntos';
import { hacer, avisar } from './avisos';

// Con un auto (v) busca su modelo; con id abre uno guardado; sin nada, crea uno nuevo.
export default function HojaModelo({ v, id, abierta, cerrar }) {
  const modelos = useDato('modelos');
  const [creado, setCreado] = useState('');
  const m = modelos.find(x => x.id === (creado || id)) || (v ? modeloDe(modelos, v) : null);
  const salir = () => { setCreado(''); cerrar(); };
  return <Hoja abierta={abierta} cerrar={salir} titulo={m ? nombreModelo(m) : v ? [v.make, v.model].filter(Boolean).join(' ') : 'Nuevo modelo'} ancha>{m ? <Modelo key={m.id} m={m} /> : <Datos v={v} luego={setCreado} />}</Hoja>;
}

function BotonPagina({ marca }) {
  return <a className="btn" href={paginaObd(marca)} target="_blank" rel="noreferrer"><ExternalLink />Buscar la ficha OBD2 en Klavkarr</a>;
}

function Datos({ m, v, luego }) {
  const [f, setF] = useState({ marca: (m?.marca || v?.make || '').trim(), modelo: (m?.modelo || v?.model || '').trim(), desde: m?.desde || '', hasta: m?.hasta || '' });
  const campo = (k, extra) => <input value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} {...extra} />;
  const enviar = async e => {
    e.preventDefault();
    const d = Object.fromEntries(Object.entries(f).map(([k, x]) => [k, x.trim()]));
    if (d.desde && d.hasta && Number(d.desde) > Number(d.hasta)) { avisar('El año "desde" es mayor que el "hasta"', 'error'); return; }
    const id = await hacer(() => guardarModelo({ ...(m ? { id: m.id } : { lugares: {}, ficha: {} }), ...d }), m ? 'Modelo guardado' : 'Modelo creado');
    if (id) luego(m?.id || id);
  };
  const anio = { inputMode: 'numeric', pattern: '(19|20)\\d\\d', maxLength: 4, title: 'Un año de cuatro números', placeholder: 'Todos' };
  return (
    <form className="formulario" onSubmit={enviar}>
      {!m && <p className="suave">Lo que cargues acá queda para todos los autos de este modelo: dónde está cada cosa, aceites, torques y presiones.</p>}
      <div className="par"><Campo etiqueta="Marca">{campo('marca', { required: true })}</Campo><Campo etiqueta="Modelo">{campo('modelo', { required: true })}</Campo></div>
      <div className="par"><Campo etiqueta="Desde el año">{campo('desde', anio)}</Campo><Campo etiqueta="Hasta el año">{campo('hasta', anio)}</Campo></div>
      <button className="btn primario">{m ? 'Guardar' : 'Crear ficha del modelo'}</button>
      {!m && <BotonPagina marca={f.marca} />}
    </form>
  );
}

function Modelo({ m }) {
  const [vista, setVista] = useState('lugares');
  const [lugar, setLugar] = useState('');
  const [editar, setEditar] = useState(false);
  if (editar) return <Datos m={m} luego={() => setEditar(false)} />;
  const l = LUGARES.find(x => x.id === lugar);
  return (
    <div className="formulario">
      <Pestanas etiqueta="Ver" valor={vista} cambiar={setVista} opciones={[{ id: 'lugares', titulo: 'Dónde está' }, { id: 'ficha', titulo: 'Ficha técnica' }]} />
      {vista === 'ficha' ? <Ficha m={m} /> : (
        <>
          <div className="lista bordeada">{LUGARES.map(x => { const d = m.lugares?.[x.id]; return (
            <button type="button" className="fila" key={x.id} onClick={() => setLugar(x.id)}><span className={`ico ${d?.texto || d?.fotos ? 'azul' : ''}`}><MapPin /></span><span className="medio"><span className="t">{x.titulo}</span><span className="d">{d?.texto || (d?.fotos ? 'Ver foto' : 'Sin cargar')}</span></span><ChevronRight aria-hidden /></button>); })}</div>
          <BotonPagina marca={m.marca} />
        </>
      )}
      <button type="button" className="enlace" onClick={() => setEditar(true)}><Pencil />Cambiar modelo o años</button>
      <Hoja abierta={!!l} cerrar={() => setLugar('')} titulo={l?.titulo || ''}>{l && <Lugar key={l.id} m={m} l={l} cerrar={() => setLugar('')} />}</Hoja>
    </div>
  );
}

function Lugar({ m, l, cerrar }) {
  const d = m.lugares?.[l.id] || {};
  const [txt, setTxt] = useState(d.texto || '');
  const poner = c => guardarModelo({ id: m.id, lugares: { ...m.lugares, [l.id]: { ...d, ...c } } });
  return (
    <form className="formulario" onSubmit={async e => { e.preventDefault(); if (await hacer(() => poner({ texto: txt.trim() }), 'Guardado')) cerrar(); }}>
      <Campo etiqueta="Dónde está"><textarea value={txt} onChange={e => setTxt(e.target.value)} placeholder={l.ejemplo} /></Campo>
      <Adjuntos id={`modelo-${m.id}-${l.id}`} titulo="Fotos" alCambiar={n => { if (n !== (d.fotos || 0)) hacer(() => poner({ fotos: n, texto: txt.trim() })); }} />
      <button className="btn primario">Guardar</button>
    </form>
  );
}

function Ficha({ m }) {
  const vacia = !Object.values(m.ficha || {}).some(Boolean);
  const [editar, setEditar] = useState(vacia);
  const [f, setF] = useState(m.ficha || {});
  if (!editar) return (
    <>
      {FICHA.map(([g, l]) => { const con = l.filter(([k]) => m.ficha[k]); return con.length > 0 && <div key={g}><h3 className="grupo-titulo">{g}</h3><div className="renglones datos-ficha">{con.map(([k, t]) => <div key={k}><span>{t}</span><b>{m.ficha[k]}</b></div>)}</div></div>; })}
      {m.ficha.notas && <p className="nota-caja">{m.ficha.notas}</p>}
      <button type="button" className="btn" onClick={() => setEditar(true)}>Cambiar datos</button>
    </>
  );
  return (
    <form className="formulario" onSubmit={async e => { e.preventDefault(); const ficha = Object.fromEntries(Object.entries(f).map(([k, x]) => [k, x.trim()])); if (await hacer(() => guardarModelo({ id: m.id, ficha }), 'Ficha guardada')) setEditar(!Object.values(ficha).some(Boolean)); }}>
      <p className="suave">Copiá los datos del manual del auto. Lo que no sepas, dejalo vacío.</p>
      {FICHA.map(([g, l]) => <fieldset key={g} className="grupo-campos"><legend>{g}</legend><div className="par">{l.map(([k, t, ej]) => <Campo key={k} etiqueta={t}><input value={f[k] || ''} placeholder={ej} onChange={e => setF({ ...f, [k]: e.target.value })} /></Campo>)}</div></fieldset>)}
      <Campo etiqueta="Notas"><textarea value={f.notas || ''} onChange={e => setF({ ...f, notas: e.target.value })} /></Campo>
      <button className="btn primario">Guardar ficha</button>
    </form>
  );
}
