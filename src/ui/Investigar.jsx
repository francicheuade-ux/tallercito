import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Sparkles } from 'lucide-react';
import { actualizarOrden } from '../nucleo/acciones';
import { explicar } from '../nucleo/diagnostico';
import { sintomaDe } from '../nucleo/sintomas';
import { fechaCorta } from '../nucleo/reglas';
import { ErrorServidor, codigoGuardado, guardarCodigo, investigar } from '../nucleo/servidor';
import { Campo, Hoja } from './piezas';
import { hacer } from './avisos';

export function PedirCodigo({ alGuardar }) {
  const [v, setV] = useState('');
  return (
    <form className="formulario" onSubmit={e => { e.preventDefault(); guardarCodigo(v); alGuardar(); }}>
      <Campo etiqueta="Código del taller" ayuda="Es el que se cargó en Vercel. Se pide una sola vez en este aparato."><input type="password" autoComplete="off" value={v} onChange={e => setV(e.target.value)} required minLength={12} /></Campo>
      <button className="btn primario">Continuar</button>
    </form>
  );
}

// El texto llega con títulos «## » y listas numeradas o con guiones.
const limpio = t => t.replace(/\*\*/g, '');
function Texto({ t }) {
  const i = t.indexOf('## '), bloques = [];
  limpio(i > 0 ? t.slice(i) : t).split('\n').map(x => x.trim()).filter(Boolean).forEach(l => {
    const n = l.match(/^\d+[.)]\s+(.*)/), g = l.match(/^[-•*]\s+(.*)/), tipo = l.startsWith('## ') ? 'h' : n ? 'ol' : g ? 'ul' : 'p', txt = tipo === 'h' ? l.slice(3) : (n || g)?.[1] || l, u = bloques.at(-1);
    if ((tipo === 'ol' || tipo === 'ul') && u?.tipo === tipo) u.l.push(txt); else bloques.push({ tipo, l: [txt] });
  });
  return <div className="hallado">{bloques.map((b, k) => (b.tipo === 'h' ? <h3 key={k} className="grupo-titulo">{b.l[0]}</h3> : b.tipo === 'p' ? <p key={k}>{b.l[0]}</p> : <b.tipo key={k} className="medir">{b.l.map((x, j) => <li key={j}>{x}</li>)}</b.tipo>))}</div>;
}

const sitio = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const Fuentes = ({ l }) => l.length > 0 && <div><h3 className="grupo-titulo">De dónde salió</h3><div className="lista bordeada">{l.map(f => <a className="fila" key={f.url} href={f.url} target="_blank" rel="noreferrer"><span className="medio"><span className="t">{f.titulo}</span><span className="d">{sitio(f.url)}</span></span><ExternalLink aria-hidden /></a>)}</div></div>;

export default function HojaInvestigar({ r, auto, abierta, cerrar }) {
  return <Hoja abierta={abierta} cerrar={cerrar} titulo="Investigar la falla" ancha>{abierta && <Investigar r={r} auto={auto} />}</Hoja>;
}

function Investigar({ r, auto }) {
  const [hayCodigo, setHayCodigo] = useState(!!codigoGuardado()), [detalle, setDetalle] = useState('');
  const [x, setX] = useState(r.investigacion || null), [corre, setCorre] = useState(false), [err, setErr] = useState('');
  const corte = useRef(null);
  useEffect(() => () => corte.current?.abort(), []);
  if (!hayCodigo) return <PedirCodigo alGuardar={() => { setErr(''); setHayCodigo(true); }} />;
  const nombre = [auto.make, auto.model, auto.engine || auto.motor, auto.year].filter(Boolean).join(' ');
  const codigos = (r.fallas || []).map(f => `${f.codigo} (${explicar(f.codigo).titulo})`), sintomas = (r.sintomas || []).map(s => `${sintomaDe(s.id)?.titulo || s.id}: ${s.resultado}`);
  const enviar = async e => {
    e.preventDefault();
    corte.current = new AbortController();
    setCorre(true); setErr('');
    let texto = ''; const fuentes = [];
    setX(null);
    try {
      const fin = await investigar({ auto: nombre, codigos, sintomas, detalle }, p => {
        if (p.texto) texto += p.texto;
        if (p.fuente) fuentes.push(p.fuente);
        if (p.texto || p.fuente) setX({ texto, fuentes: [...fuentes] });
      }, corte.current.signal);
      const listo = { texto, fuentes, fecha: new Date().toISOString(), cortado: !!fin.cortado, deMemoria: !!fin.deMemoria };
      setX(listo);
      if (texto) await hacer(() => actualizarOrden(r.id, { investigacion: listo }), 'Quedó guardado en la orden');
    } catch (e2) {
      if (e2.name === 'AbortError') return;
      setX(texto ? { texto, fuentes, cortado: true } : r.investigacion || null);
      setErr(e2 instanceof ErrorServidor ? e2.message : 'No hay conexión con el servidor. Revisá internet.');
      if (e2.datos?.codigo) setHayCodigo(false);
    }
    setCorre(false);
  };
  return (
    <div className="formulario">
      <form className="formulario" onSubmit={enviar}>
        <p><b>{nombre}</b>{codigos.length > 0 && <><br />{codigos.join('; ')}</>}{sintomas.length > 0 && <><br />{sintomas.join('; ')}</>}</p>
        <Campo etiqueta="Qué le pasa" ayuda="Contá cuándo falla y qué ya probaste. No pongas datos del cliente: esto sale a internet."><textarea value={detalle} onChange={e => setDetalle(e.target.value)} maxLength={1200} placeholder="En frío arranca bien, caliente tironea en subida. Ya le cambié bujías." /></Campo>
        <button className={x && !corre ? 'btn' : 'btn primario'} disabled={corre || !(detalle.trim() || codigos.length || sintomas.length)}><Sparkles />{corre ? 'Investigando' : x ? 'Investigar de nuevo' : 'Investigar'}</button>
      </form>
      {err && <div className="alerta mal" role="alert">{err}</div>}
      {corre && !x && <p className="suave" role="status">Buscando y leyendo páginas. Puede tardar un par de minutos.</p>}
      {x && <>{x.fecha && <p className="suave chica">Investigado el {fechaCorta(x.fecha)}</p>}<Texto t={x.texto} />{x.cortado && <p className="suave chica">Quedó incompleto.</p>}{x.deMemoria && <p className="alerta">No se pudo buscar en internet: esto lo contestó de memoria.</p>}<Fuentes l={x.fuentes || []} />{!corre && <p className="suave chica">Lo arma una inteligencia artificial y puede equivocarse. Medí antes de cambiar una pieza.</p>}</>}
    </div>
  );
}
