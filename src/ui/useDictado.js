import { useCallback, useEffect, useRef, useState } from 'react';
import { autoDicho, interpretar } from '../nucleo/dictado';

export const voz = () => window.SpeechRecognition || window.webkitSpeechRecognition;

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

// Escucha, entiende y deja corregir. r: el auto del que se habla; si no se sabe, sale de ordenes.
export function useDictado({ r, ordenes, arranca = true, inicial = '', hechas }) {
  const [oyendo, setOyendo] = useState(() => arranca && !!voz());
  const [ayuda, setAyuda] = useState(() => (!arranca || voz() ? '' : AYUDA.otro));
  const [texto, setTexto] = useState(inicial);
  const [partes, setPartes] = useState(() => hechas || (inicial ? interpretar(inicial, r) : []));
  const [elegido, setElegido] = useState(r?.id || '');
  const oido = useRef(null), dicho = useRef(inicial), aMano = useRef('');

  // Al agregar algo más, lo que ya se corrigió a mano queda como está.
  const entender = useCallback((t, id, nuevo) => {
    const suyo = r || (ordenes || []).find(o => o.id === aMano.current) || autoDicho(t, ordenes || []) || (ordenes || []).find(o => o.id === id);
    dicho.current = t; setTexto(t); if (suyo?.id) setElegido(suyo.id);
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
    if (arranca && voz()) abrirOido();
    return () => oido.current?.soltar();
  }, [abrirOido, arranca]);

  return {
    oyendo, ayuda, texto, partes, elegido, entender,
    hablar: () => { if (!voz()) { setAyuda(AYUDA.otro); return; } setAyuda(''); setOyendo(true); abrirOido(); },
    parar: () => oido.current?.parar(),
    elegir: id => { aMano.current = id; setElegido(id); },
    cambiar: (i, c) => setPartes(l => l.map((p, j) => (j === i ? { ...p, ...c } : p))),
    quitar: i => setPartes(l => l.filter((_, j) => j !== i)),
  };
}
