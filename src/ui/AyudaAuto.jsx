import { useState } from 'react';
import { BookOpen, ChevronRight, ExternalLink, MapPin, Plus, Search } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { guardarDiagrama } from '../nucleo/acciones';
import { diagramasPara } from '../nucleo/diagnostico';
import { fichaObd, fuentesDe } from '../nucleo/fuentes';
import { buscarDocumentos, diagramasWeb, fallasConocidas, manualesTaller } from '../nucleo/material';
import { modeloDe } from '../nucleo/modelos';
import { Campo, Hoja } from './piezas';
import Adjuntos from './Adjuntos';
import { hacer } from './avisos';

// Todo lo que ya hay sobre este auto: lo que guardó el taller primero, después lo publicado afuera.
export default function AyudaAuto({ v, abierta, cerrar }) {
  return <Hoja abierta={abierta} cerrar={cerrar} titulo={[v?.make, v?.model, v?.year].filter(Boolean).join(' ')} ancha>{abierta && <Ayuda v={v} />}</Hoja>;
}

export function Ayuda({ v }) {
  const modelos = useDato('modelos'), diagramas = useDato('diagramas');
  const [ver, setVer] = useState('');
  const [q, setQ] = useState('');
  const webs = diagramasWeb(v), fallas = fallasConocidas(v), taller = manualesTaller(v);
  const m = modeloDe(modelos, v), propio = m?.lugares?.obd?.texto, obd = fichaObd(v), mios = diagramasPara(diagramas, v), d = mios.find(x => x.id === ver);
  return (
    <div className="formulario">
      {(propio || obd) && <div className="donde-obd"><MapPin aria-hidden /><div><h3>Ficha OBD2</h3><p>{propio || `${obd.donde}.`}</p>{!propio && <p className="suave chica">Dato de Klavkarr, puede variar según la versión.</p>}{obd && <a className="enlace" href={obd.url} target="_blank" rel="noreferrer">Ver fotos</a>}</div></div>}
      {fallas.length > 0 && <div><h3 className="grupo-titulo">Fallas conocidas de este modelo</h3>
        <div className="lista bordeada">{fallas.map(x => <details className="falla" key={x.titulo}><summary className="fila"><span className="medio"><span className="t">{x.titulo}</span><span className="d">{x.sintoma}</span></span><ChevronRight aria-hidden /></summary><div className="falla-cuerpo"><p><b>Qué mirar:</b> {x.mirar}</p>{x.codigos && <p><b>Códigos:</b> {x.codigos}</p>}<a className="enlace" href={x.url} target="_blank" rel="noreferrer">Leer en {x.sitio}</a></div></details>)}</div>
        <p className="suave chica nota-fuente">Son pistas de foros y sitios de taller, no un diagnóstico.</p></div>}
      <div><h3 className="grupo-titulo">Diagramas y manuales de taller</h3>
        <div className="lista bordeada">
          {webs.map(x => <Enlace key={x.url} t={x.titulo} d={[x.detalle, x.sitio].filter(Boolean).join('. ')} url={x.url} />)}
          {taller && <Enlace t="Manuales de taller en PDF" d="Los que haya para este modelo, en Opinautos" url={taller} />}
        </div>
        {webs.some(x => /scribd|slideshare|pdfcoffee/.test(x.sitio)) && <p className="suave chica nota-fuente">Los subió otra gente: compará año y motor antes de medir. Scribd puede pedir una cuenta para verlos enteros.</p>}
        <div className="campo busca-doc"><span className="con-boton"><input value={q} onChange={e => setQ(e.target.value)} placeholder="Balizas, ABS, inyección" aria-label="Qué diagrama buscás" onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); window.open(buscarDocumentos(v, q ? `diagrama ${q}` : ''), '_blank', 'noopener'); } }} /><a className="btn" href={buscarDocumentos(v, q ? `diagrama ${q}` : '')} target="_blank" rel="noreferrer"><Search />Buscar</a></span><span className="ayuda">Busca solo en los sitios donde se suben manuales completos.</span></div></div>
      <div><h3 className="grupo-titulo">En internet</h3>
        <div className="lista bordeada">{fuentesDe(v).map(f => <Enlace key={f.id} t={f.titulo} d={f.sitio} url={f.url} />)}</div></div>
      <div><h3 className="grupo-titulo">Diagramas guardados</h3>
        {mios.length > 0 && <div className="lista bordeada">{mios.map(x => <button type="button" className="fila" key={x.id} onClick={() => setVer(x.id)}><span className="ico"><BookOpen /></span><span className="medio"><span className="t">{x.titulo}</span></span><ChevronRight aria-hidden /></button>)}</div>}
        <Nuevo v={v} luego={setVer} /></div>
      <Hoja abierta={!!d} cerrar={() => setVer('')} titulo={d?.titulo || ''} ancha>{d && <div className="formulario">{d.notas && <p className="nota-caja">{d.notas}</p>}{/^https?:\/\//.test(d.enlace || '') && <a className="btn" href={d.enlace} target="_blank" rel="noreferrer"><ExternalLink />Abrir enlace</a>}<Adjuntos id={d.id} titulo="Imágenes y PDF" pdf pegar /></div>}</Hoja>
    </div>
  );
}

const Enlace = ({ t, d, url }) => <a className="fila" href={url} target="_blank" rel="noreferrer"><span className="medio"><span className="t">{t}</span>{d && <span className="d">{d}</span>}</span><ExternalLink aria-hidden /></a>;

function Nuevo({ v, luego }) {
  const [t, setT] = useState('');
  const enviar = async e => {
    e.preventDefault();
    const id = await hacer(() => guardarDiagrama({ titulo: t.trim(), marca: (v.make || '').trim(), modelo: (v.model || '').trim(), anios: String(v.year || ''), sistema: 'Eléctrico', enlace: '', notas: '' }), 'Ahora pegá o subí la imagen');
    if (id) { setT(''); luego(id); }
  };
  return <form onSubmit={enviar}><Campo etiqueta="Guardar uno para este modelo" ayuda="Copiá la imagen de la página y pegala en el paso siguiente."><span className="con-boton"><input value={t} onChange={e => setT(e.target.value)} placeholder="Fusiblera del motor" /><button className="btn" disabled={!t.trim()}><Plus />Guardar</button></span></Campo></form>;
}
