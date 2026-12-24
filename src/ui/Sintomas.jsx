import { useState } from 'react';
import { BookOpen, ChevronRight, ExternalLink, ListChecks, RotateCcw, Undo2 } from 'lucide-react';
import { actualizarOrden } from '../nucleo/acciones';
import { SINTOMAS, andar, sintomaDe } from '../nucleo/sintomas';
import { casosSintoma, videos } from '../nucleo/fuentes';
import { Boton, Hoja } from './piezas';
import { Esquema } from './Esquemas';

export function ListaSintomas({ elegir }) {
  return <div className="lista bordeada">{SINTOMAS.map(s => <button type="button" className="fila" key={s.id} onClick={() => elegir(s.id)}><span className="medio"><span className="t">{s.titulo}</span><span className="d">{s.de}</span></span><ChevronRight aria-hidden /></button>)}</div>;
}

export function HojaSintoma({ r, v, inicial = '', abierta, cerrar }) {
  const [id, setId] = useState(inicial);
  const salir = () => { setId(''); cerrar(); };
  const actual = id || inicial;
  return <Hoja abierta={abierta} cerrar={salir} titulo={actual ? sintomaDe(actual).titulo : '¿Qué le pasa al auto?'} ancha>{actual ? <Preguntas key={actual} id={actual} r={r} v={v} cerrar={salir} /> : <ListaSintomas elegir={setId} />}</Hoja>;
}

function Preguntas({ id, r, v, cerrar }) {
  const [resp, setResp] = useState([]);
  const [ver, setVer] = useState(false);
  const { nodo, camino } = andar(id, resp);
  const volver = () => { setResp(resp.slice(0, -1)); setVer(false); };
  const guardar = () => {
    const tareas = r.tareas || [];
    return actualizarOrden(r.id, {
      sintomas: [...(r.sintomas || []).filter(s => s.id !== id), { id, resultado: nodo.r, camino }],
      ...(r.status === 'entregado' ? {} : { tareas: [...tareas, ...nodo.m.filter(t => !tareas.some(x => x.t === t)).map(t => ({ t, ok: false }))] }),
    });
  };
  return (
    <div className="formulario">
      {camino.length > 0 && <ol className="camino">{camino.map(c => <li key={c.q}><span>{c.q}</span><b>{c.si ? 'Sí' : 'No'}</b></li>)}</ol>}
      {nodo.r ? (
        <div className="final" role="status">
          <h3 className="titulo-codigo">{nodo.r}</h3><p className="suave">Es lo más probable. Revisalo en este orden:</p>
          {nodo.ojo && <div className="alerta mal">{nodo.ojo}</div>}
          <ol className="medir">{nodo.m.map(t => <li key={t}>{t}</li>)}</ol>
          {ver && <Esquema id={nodo.e} />}
        </div>
      ) : (
        <div className="pregunta" role="status"><p className="q">{nodo.q}</p>{nodo.ayuda && <p className="suave">{nodo.ayuda}</p>}
          <div className="par"><button type="button" className="btn grande" onClick={() => setResp([...resp, true])}>Sí</button><button type="button" className="btn grande" onClick={() => setResp([...resp, false])}>No</button></div></div>
      )}
      {nodo.r && r && <Boton className="btn primario" alTocar={guardar} exito="Guardado en la orden" luego={cerrar}><ListChecks />{r.status === 'entregado' ? 'Guardar en la orden' : 'Guardar y pasar a tareas'}</Boton>}
      {v && <div className="botones"><a className="btn chico" href={casosSintoma(id, sintomaDe(id).titulo, v)} target="_blank" rel="noreferrer"><ExternalLink />Casos en otros {v.model}</a>{nodo.r && <a className="btn chico" href={videos(v.make, v.model, v.year, nodo.r)} target="_blank" rel="noreferrer"><ExternalLink />Videos</a>}</div>}
      <div className="botones">
        {nodo.e && !ver && <button type="button" className="btn chico" onClick={() => setVer(true)}><BookOpen />Cómo medir</button>}
        {resp.length > 0 && <button type="button" className="btn chico" onClick={volver}><Undo2 />Volver un paso</button>}
        {resp.length > 1 && <button type="button" className="btn chico" onClick={() => { setResp([]); setVer(false); }}><RotateCcw />Empezar de nuevo</button>}
      </div>
    </div>
  );
}
