import { useState } from 'react';
import { Mic, X } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { guardarDictado } from '../nucleo/acciones';
import { TIPOS, queTilda, sinTexto } from '../nucleo/dictado';
import { formatearPatente } from '../nucleo/reglas';
import { Hoja } from './piezas';
import { avisar, hacer } from './avisos';
import { useDictado, voz } from './useDictado';

export function BotonHablar({ r, ordenes, className = 'btn' }) {
  const [abierta, setAbierta] = useState(false);
  return <><button type="button" className={className} onClick={() => setAbierta(true)}><Mic />Hablar</button>
    <Hoja abierta={abierta} cerrar={() => setAbierta(false)} titulo={r ? `Contame de ${r.vehicle || 'este auto'}` : 'Contame qué hiciste'}><Dictado r={r} ordenes={ordenes} cerrar={() => setAbierta(false)} /></Hoja></>;
}

export function Oyendo({ d, children }) {
  return (
    <div className="oyendo">
      <button type="button" className="oido" onClick={d.parar} aria-label="Terminé de hablar"><Mic /></button>
      <p className="dicho" aria-live="polite">{d.texto || 'Te escucho…'}</p>
      <p className="suave">{children}</p>
      <button type="button" className="btn" onClick={d.parar}>Listo</button>
    </div>
  );
}

// Lo que se entendió, para corregirlo antes de guardar. Se muestra qué tarea se va a tildar.
export function Partes({ d, tareas }) {
  const tilda = queTilda(d.partes, tareas);
  return d.partes.length > 0 && <div className="partes" aria-label="Se va a guardar así">{d.partes.map((p, i) => (
    <div key={i} className={p.tipo}>
      <select value={p.tipo} onChange={e => d.cambiar(i, { tipo: e.target.value })} aria-label="Qué es">{TIPOS.map(t => <option key={t.id} value={t.id}>{t.titulo}</option>)}</select>
      <button type="button" className="icono-btn" onClick={() => d.quitar(i)} aria-label={`Quitar ${p.t || p.tipo}`}><X /></button>
      {!sinTexto(p.tipo) && <input value={p.t} onChange={e => d.cambiar(i, { t: e.target.value })} aria-label="Detalle" />}
      {tilda[i] && <small>Tilda la tarea «{tilda[i]}»</small>}
    </div>))}</div>;
}

function Dictado({ r, ordenes, cerrar }) {
  const d = useDictado({ r, ordenes });
  const mecanico = useDato('mecanico');
  const auto = r || (ordenes || []).find(o => o.id === d.elegido);
  const guardar = async e => {
    e.preventDefault();
    if (!auto) { avisar('Elegí de qué auto hablás', 'error'); return; }
    if (d.partes.some(p => !sinTexto(p.tipo) && !p.t.trim())) { avisar('Hay un renglón vacío. Completalo o quitalo.', 'error'); return; }
    if (await hacer(() => guardarDictado(auto.id, d.partes, mecanico || undefined), `Guardado en ${auto.vehicle || 'la orden'}`)) cerrar();
  };

  if (d.oyendo) return <Oyendo d={d}>{r ? 'Por ejemplo: «cambié pastillas, falta purgar, necesito líquido de frenos».' : 'Decí el auto y qué hiciste: «la Hilux, cambié pastillas, falta purgar».'}</Oyendo>;
  return (
    <form className="formulario dictado" onSubmit={guardar}>
      {d.ayuda && <p className="alerta calma">{d.ayuda}</p>}
      <label className="campo"><span className="etiqueta">Lo que dijiste</span><textarea value={d.texto} onChange={e => d.entender(e.target.value, d.elegido)} rows={2} placeholder="Cambié pastillas, falta purgar" /></label>
      {!r && <label className="campo"><span className="etiqueta">Auto</span><select value={d.elegido} onChange={e => d.elegir(e.target.value)}><option value="">Elegí el auto</option>{(ordenes || []).map(o => <option key={o.id} value={o.id}>{[o.vehicle || 'Vehículo', formatearPatente(o.plate)].filter(Boolean).join(', ')}</option>)}</select></label>}
      <Partes d={d} tareas={auto?.tareas} />
      {mecanico && <p className="suave">Queda a nombre de {mecanico}.</p>}
      <button className="btn primario grande" disabled={!d.partes.length}>Guardar</button>
      {voz() && <button type="button" className="btn" onClick={d.hablar}><Mic />{d.texto ? 'Agregar algo más' : 'Probar de nuevo'}</button>}
    </form>
  );
}
