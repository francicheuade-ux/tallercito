// Entiende lo que dice el mecánico, sin servicios de afuera: parte la frase y decide qué es cada pedazo.
// El reconocimiento de voz casi no pone comas, así que se corta donde arranca otra acción.
import { normalizarPatente } from './reglas';

export const TIPOS = [
  { id: 'hecho', titulo: 'Hecho' }, { id: 'tarea', titulo: 'Para hacer' }, { id: 'falta', titulo: 'Falta repuesto' }, { id: 'nota', titulo: 'Anotar' },
  { id: 'arrancar', titulo: 'Arrancar el reloj', solo: true }, { id: 'parar', titulo: 'Parar el reloj', solo: true }, { id: 'terminar', titulo: 'Auto terminado', solo: true },
];
export const sinTexto = tipo => !!TIPOS.find(t => t.id === tipo)?.solo;

const llano = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const mayuscula = s => s.charAt(0).toUpperCase() + s.slice(1);
const palabras = s => llano(s).match(/[a-z0-9]+/g) || [];

const L = '(?<![\\p{L}\\d])', R = '(?![\\p{L}\\d])';
const PASADO = '(?!(?:así|ahí|aquí|allí|café|esté|qué|porqué)(?!\\p{L}))\\p{L}{2,}[éí]|hice|puse|hicimos|pusimos|\\p{L}{3,}amos';
const LE = '(?:(?:se )?(?:les?|l[oa]s?|se) )?';
const PEDIR = '(?:me |nos )?(?:hace |hacen )?faltan?|necesito|necesitamos';
const ACCION = `${PEDIR}|hay que|tengo que|tenemos que|anotá|anota|ojo|empiezo|arranco|paro|está listo|está lista|quedó listo|quedó lista|${PASADO}`;
const CORTE = new RegExp(`${L}(?:(?:y|e|pero|también|después|además|luego|todavía)\\s+)*(?:(?:ya|no)\\s+)?${LE}(?:${ACCION})${R}`, 'giu');
const ENLACES = /^(?:(?:y|e|pero|también|después|además|luego|bueno|entonces|ya)\s+)+/iu;
const INFINITIVO = /^\p{L}{2,}(?:ar|er|ir)(?:l[oa]s?)?(?!\p{L})/iu;
const re = x => new RegExp(`^(?:${x})${R}\\s*`, 'iu');
const R_PEDIR = re(PEDIR), R_COMPRAR = re('(?:hay que |tengo que |tenemos que )?(?:pedir|comprar|pedí|comprá)'), R_HAY = re('hay que|tengo que|tenemos que'), R_PASADO = re(`${LE}(?:${PASADO})`);
const R_ARRANCAR = re('empiezo|empecé|arranco|arranqué|empezar|arrancar'), R_PARAR = re('paro|paré|pausa'), R_TERMINE = re('terminé|terminamos|terminado');
const R_LISTO = /^(?:(?:el|la)\s+[\p{L}\d ]+\s)?(?:(?:está|quedó)\s+)?list[oa]$/iu;
const VI = re('encontré|noté|vi|escuché|sentí|encontramos|creí|pensé');

const delAuto = r => palabras(r?.vehicle).filter(p => p.length > 2 && !/^\d+$/.test(p));
// Lo que solo nombra al auto no es una tarea.
const soloAuto = (t, r) => { const n = [...delAuto(r), 'el', 'la', 'con', 'de', 'del', 'en', 'auto', 'camioneta', 'trabajo', 'todo', 'a', 'interno', String(r?.interno || '')]; return palabras(t).every(p => n.includes(p)); };

const raiz = p => p.slice(0, 5);
const COMUNES = ['para', 'cambi', 'revis', 'hacer', 'poner', 'todo', 'todos', 'todas', 'delan', 'trase'];
const claves = t => palabras(t).filter(p => p.length > 3).map(raiz).filter(p => !COMUNES.includes(p));
export function tareaDe(texto, tareas) {
  const dicho = claves(texto);
  let mejor = -1, puntos = 0.49;
  (tareas || []).forEach((t, i) => { const c = claves(t.t); if (t.ok || !c.length) return; const p = c.filter(x => dicho.includes(x)).length / c.length; if (p > puntos) { puntos = p; mejor = i; } });
  return mejor;
}

function clasificar(pedazo, r) {
  const t = pedazo.replace(ENLACES, '').trim(), sin = x => t.replace(x, '').trim();
  if (!t || soloAuto(t, r)) return null;
  if (/^(?:todavía )?no\s/iu.test(t)) return { tipo: 'nota', t };
  if (R_LISTO.test(t)) return { tipo: 'terminar', t: '' };
  if (R_TERMINE.test(t)) { const q = sin(R_TERMINE); return !q || soloAuto(q, r) ? { tipo: 'terminar', t: '' } : { tipo: 'hecho', t: q.replace(/^(?:de|con)\s+/i, '') }; }
  if (R_ARRANCAR.test(t) && soloAuto(sin(R_ARRANCAR), r)) return { tipo: 'arrancar', t: '' };
  if (R_PARAR.test(t) && soloAuto(sin(R_PARAR), r)) return { tipo: 'parar', t: '' };
  if (R_COMPRAR.test(t) && sin(R_COMPRAR)) return { tipo: 'falta', t: sin(R_COMPRAR) };
  if (R_PEDIR.test(t) && sin(R_PEDIR)) { const q = sin(R_PEDIR); return R_COMPRAR.test(q) ? { tipo: 'falta', t: q.replace(R_COMPRAR, '') } : { tipo: INFINITIVO.test(q) ? 'tarea' : 'falta', t: q }; }
  if (R_HAY.test(t) && sin(R_HAY)) return { tipo: 'tarea', t: sin(R_HAY) };
  if (VI.test(t)) return { tipo: 'nota', t };
  if (R_PASADO.test(t)) return { tipo: 'hecho', t };
  if (INFINITIVO.test(t)) return { tipo: 'tarea', t };
  return { tipo: 'nota', t: t.replace(re('anotá|anota|anotar'), '').replace(/^que\s+/i, '') || t };
}

export function interpretar(texto, r) {
  const cortado = (texto || '').normalize('NFC').replace(CORTE, (x, ...a) => (a.at(-2) ? `\n${x}` : x));
  return cortado.split(/\n|[.;]+(?=\s|$)|,(?=\s)/).map(p => clasificar(p.replace(/\s+/g, ' ').replace(/[\s,]+(?:y|e|pero)?\s*$/i, '').trim(), r)).filter(Boolean)
    .map(p => ({ ...p, t: mayuscula(p.t) }));
}

// De qué auto habla: por el modelo, la patente o el interno. Si hay dos iguales, no adivina.
export function autoDicho(texto, ordenes) {
  const t = palabras(texto), junto = t.join('').toUpperCase(), interno = llano(texto).match(/interno (?:numero )?(\w+)/)?.[1];
  const con = ordenes.map(r => ({ r, n: (normalizarPatente(r.plate).length > 5 && junto.includes(normalizarPatente(r.plate)) ? 10 : 0) + (interno && llano(String(r.interno || '')) === interno ? 5 : 0) + delAuto(r).filter(p => t.includes(p)).length })).filter(x => x.n).sort((a, b) => b.n - a.n);
  return con.length && con[0].n > (con[1]?.n || 0) ? con[0].r : null;
}
