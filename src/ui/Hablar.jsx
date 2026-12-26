import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, X } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { guardarDictado } from '../nucleo/acciones';
import { TIPOS, autoDicho, interpretar, queTilda, sinTexto } from '../nucleo/dictado';
import { formatearPatente } from '../nucleo/reglas';
import { Hoja } from './piezas';
import { avisar, hacer } from './avisos';

const voz = () => window.SpeechRecognition || window.webkitSpeechRecognition;

// Escucha una frase. Si el equipo no deja, avisa para escribir o usar el micrófono del teclado.
function escuchar({ alOir, alTerminar }) {
  const v = new (voz())();
  let texto = '', fin = false, arranco = false;
  const terminar = motivo => { if (fin) return; fin = true; clearTimeout(t); alTerminar(texto, motivo); };
  // En algunos iPhone el pedido queda colgado sin decir nada.
  const t = setTimeout(() => { if (!arranco) { terminar('nada'); v.abort(); } }, 8000);
  v.lang = 'es-AR'; v.interimResults = true; v.maxAlternatives = 1;
  v.onaudiostart = v.onstart = () => { arranco = true; };
  v.onresult = e => { texto = [...e.results].map(r => r[0].transcript.trim()).join(' '); alOir(texto); };
  v.onerror = e => terminar(e.error === 'no-speech' ? 'silencio' : e.error === 'not-allowed' ? 'permiso' : e.error);
  v.onend = () => terminar(texto ? '' : 'silencio');
  try { v.start(); } catch (e) { console.error(e); setTimeout(() => terminar('nada')); }
  // Hay equipos que nunca avisan que terminaron: al tocar Listo se cierra igual.
  return { parar: () => { v.stop(); setTimeout(() => terminar(texto ? '' : 'silencio'), 1500); }, soltar: () => { fin = true; clearTimeout(t); v.abort(); } };
}

const AYUDA = {
  silencio: 'No se escuchó nada. Probá de nuevo, más cerca.',
  permiso: 'El micrófono está bloqueado para la app. Tocá el cuadro y usá el micrófono del teclado.',
  otro: 'Acá no se puede escuchar directo. Tocá el cuadro y usá el micrófono del teclado: funciona igual.',
};

export function BotonHablar({ r, ordenes, className = 'btn' }) {
  const [abierta, setAbierta] = useState(false);
  return <><button type="button" className={className} onClick={() => setAbierta(true)}><Mic />Hablar</button>
    <Hoja abierta={abierta} cerrar={() => setAbierta(false)} titulo={r ? `Contame de ${r.vehicle || 'este auto'}` : 'Contame qué hiciste'}><Dictado r={r} ordenes={ordenes} cerrar={() => setAbierta(false)} /></Hoja></>;
}

function Dictado({ r, ordenes = [], cerrar }) {
  const [oyendo, setOyendo] = useState(() => !!voz());
  const [ayuda, setAyuda] = useState(() => (voz() ? '' : AYUDA.otro));
  const [texto, setTexto] = useState('');
  const [partes, setPartes] = useState([]);
  const [elegido, setElegido] = useState(r?.id || '');
  const oido = useRef(null), dicho = useRef(''), aMano = useRef('');
  const mecanico = useDato('mecanico');
  const auto = r || ordenes.find(o => o.id === elegido);

  // Al agregar algo más, lo que ya se corrigió a mano queda como está.
  const entender = useCallback((t, id, nuevo) => {
    const suyo = r || ordenes.find(o => o.id === aMano.current) || autoDicho(t, ordenes) || ordenes.find(o => o.id === id);
    dicho.current = t; setTexto(t); if (suyo) setElegido(suyo.id);
    setPartes(l => (nuevo ? [...l, ...interpretar(nuevo, suyo)] : interpretar(t, suyo)));
  }, [r, ordenes]);
  const ultimo = useRef(entender);
  useEffect(() => { ultimo.current = entender; });

  const abrirOido = useCallback(() => {
    const antes = dicho.current, juntar = t => [antes, t].filter(Boolean).join('. ');
    oido.current = escuchar({
      alOir: t => setTexto(juntar(t)),
      alTerminar: (t, motivo) => { setOyendo(false); setAyuda(motivo ? AYUDA[motivo] || AYUDA.otro : ''); if (t) ultimo.current(juntar(t), '', t); },
    });
  }, []);
  useEffect(() => {
    if (voz()) abrirOido();
    return () => oido.current?.soltar();
  }, [abrirOido]);

  // Se muestra qué tarea se va a tildar, para corregirlo antes de guardar.
  const tilda = queTilda(partes, auto?.tareas);
  const cambiar = (i, c) => setPartes(l => l.map((p, j) => (j === i ? { ...p, ...c } : p)));
  const guardar = async e => {
    e.preventDefault();
    if (!auto) { avisar('Elegí de qué auto hablás', 'error'); return; }
    if (partes.some(p => !sinTexto(p.tipo) && !p.t.trim())) { avisar('Hay un renglón vacío. Completalo o quitalo.', 'error'); return; }
    if (await hacer(() => guardarDictado(auto.id, partes, mecanico || undefined), `Guardado en ${auto.vehicle || 'la orden'}`)) cerrar();
  };

  if (oyendo) return (
    <div className="oyendo">
      <button type="button" className="oido" onClick={() => oido.current?.parar()} aria-label="Terminé de hablar"><Mic /></button>
      <p className="dicho" aria-live="polite">{texto || 'Te escucho…'}</p>
      <p className="suave">{r ? 'Por ejemplo: «cambié pastillas, falta purgar, necesito líquido de frenos».' : 'Decí el auto y qué hiciste: «la Hilux, cambié pastillas, falta purgar».'}</p>
      <button type="button" className="btn" onClick={() => oido.current?.parar()}>Listo</button>
    </div>
  );
  return (
    <form className="formulario dictado" onSubmit={guardar}>
      {ayuda && <p className="alerta calma">{ayuda}</p>}
      <label className="campo"><span className="etiqueta">Lo que dijiste</span><textarea value={texto} onChange={e => entender(e.target.value, elegido)} rows={2} placeholder="Cambié pastillas, falta purgar" /></label>
      {!r && <label className="campo"><span className="etiqueta">Auto</span><select value={elegido} onChange={e => { aMano.current = e.target.value; setElegido(e.target.value); }}><option value="">Elegí el auto</option>{ordenes.map(o => <option key={o.id} value={o.id}>{[o.vehicle || 'Vehículo', formatearPatente(o.plate)].filter(Boolean).join(', ')}</option>)}</select></label>}
      {partes.length > 0 && <div className="partes" aria-label="Se va a guardar así">{partes.map((p, i) => (
        <div key={i} className={p.tipo}>
          <select value={p.tipo} onChange={e => cambiar(i, { tipo: e.target.value })} aria-label="Qué es">{TIPOS.map(t => <option key={t.id} value={t.id}>{t.titulo}</option>)}</select>
          <button type="button" className="icono-btn" onClick={() => setPartes(l => l.filter((_, j) => j !== i))} aria-label={`Quitar ${p.t || p.tipo}`}><X /></button>
          {!sinTexto(p.tipo) && <input value={p.t} onChange={e => cambiar(i, { t: e.target.value })} aria-label="Detalle" />}
          {tilda[i] && <small>Tilda la tarea «{tilda[i]}»</small>}
        </div>))}</div>}
      {mecanico && <p className="suave">Queda a nombre de {mecanico}.</p>}
      <button className="btn primario grande" disabled={!partes.length}>Guardar</button>
      {voz() && <button type="button" className="btn" onClick={() => { setAyuda(''); setOyendo(true); abrirOido(); }}><Mic />{texto ? 'Agregar algo más' : 'Probar de nuevo'}</button>}
    </form>
  );
}
