// El equipo fijo del taller: una compu o un Android con Chrome que queda conectado a la impresora
// y va sacando las etiquetas que se piden desde cualquier teléfono.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { alCambiar, aplicar, leer, nuevoId, AHORA } from './almacen';
import { PRUEBAS, abrir, elegir, hayBluetooth, recordada } from './gatito';
import { dibujar } from './rollo';
import { aFecha } from './reglas';

const EQUIPO = 'equipo', HORAS = 36e5, yo = Math.random().toString(36).slice(2);
const anotar = datos => { try { localStorage.setItem('tm_impresora', datos || ''); } catch { /* sin guardar */ } };
export const nombreGuardado = () => { try { return localStorage.getItem('tm_impresora') || ''; } catch { return ''; } };

const fuerzaGuardada = () => { try { return localStorage.getItem('tm_fuerza') || 'normal'; } catch { return 'normal'; } };
let estado = { fuerza: fuerzaGuardada(), conexion: 'no', nombre: '', error: '' }, aparato = null, linea = null, reloj = 0, ocupado = false, despierta = null, dejar = null;
const oyentes = new Set();
const poner = c => { estado = { ...estado, ...c }; oyentes.forEach(f => f()); };
export const useImpresora = () => useSyncExternalStore(f => { oyentes.add(f); return () => oyentes.delete(f); }, () => estado);

export const elegirFuerza = fuerza => { poner({ fuerza }); try { localStorage.setItem('tm_fuerza', fuerza); } catch { /* sin guardar */ } };

const cambiar = (id, datos) => aplicar([{ update: `impresiones/${id}`, datos }]);
const latir = () => aplicar([{ set: `impresiones/${EQUIPO}`, datos: { latido: AHORA, lista: !!linea, nombre: aparato?.name || '', quien: yo } }]).catch(console.error);
const quedarDespierta = async () => { try { if (document.visibilityState === 'visible') despierta = await navigator.wakeLock?.request('screen'); } catch { /* no se puede */ } };

async function enlazar() {
  if (linea) return;
  poner({ conexion: 'conectando', error: '' });
  try { linea = await abrir(aparato); poner({ conexion: 'si', nombre: aparato.name || 'Impresora' }); latir(); } catch (e) { poner({ conexion: 'cortada', error: e.message }); throw e; }
}

const pendientes = () => leer().impresiones.filter(x => x.estado === 'espera' && Date.now() - aFecha(x.pedido) < 12 * HORAS).sort((a, b) => a.pedido.localeCompare(b.pedido));
async function sacar() {
  if (ocupado || !aparato) return;
  const e = leer().impresiones.find(x => x.id === EQUIPO);
  if (e?.quien && e.quien !== yo) { soltar(false); poner({ error: 'Otro equipo pasó a manejar la impresora.' }); return; }
  const t = pendientes()[0];
  if (!t) return;
  ocupado = true;
  // De a una: la impresora tiene poca memoria, y si se corta se sabe por cuál iba.
  const faltan = t.items.flatMap(it => Array(it.n).fill({ ...it, n: 1 }));
  try {
    // Se marca antes de imprimir: si algo se corta, no sale dos veces sola.
    await cambiar(t.id, { estado: 'imprimiendo' });
    await enlazar();
    while (faltan.length) { const c = await dibujar([faltan[0]]); await linea.imprimir(c.getContext('2d').getImageData(0, 0, c.width, c.height), estado.fuerza); faltan.shift(); }
    await cambiar(t.id, { estado: 'lista' });
  } catch (x) { console.error(x); await cambiar(t.id, { estado: 'error', error: x.message, items: faltan }).catch(console.error); }
  ocupado = false;
  sacar();
}

async function empezar(d) {
  aparato = d;
  d.addEventListener('gattserverdisconnected', cortada);
  try { await enlazar(); } catch (e) { d.removeEventListener('gattserverdisconnected', cortada); aparato = null; poner({ conexion: 'no' }); throw e; }
  anotar(d.name);
  // Lo que quedó a medias o es viejo no se imprime solo.
  const viejas = leer().impresiones.filter(x => x.id !== EQUIPO && Date.now() - aFecha(x.pedido) > 24 * HORAS).map(x => ({ borrar: `impresiones/${x.id}` }));
  const cortadas = leer().impresiones.filter(x => x.estado === 'imprimiendo' && Date.now() - aFecha(x.pedido) <= 24 * HORAS).map(x => ({ update: `impresiones/${x.id}`, datos: { estado: 'error', error: 'Se cortó mientras imprimía.' } }));
  if (viejas.length + cortadas.length) await aplicar([...viejas, ...cortadas]);
  await latir();
  // La pregunta periódica también evita que la impresora se apague sola.
  reloj = setInterval(async () => { if (!ocupado) { if (linea) await linea.revisar().then(() => poner({ error: '' }), e => poner({ error: e.message })); else await enlazar().catch(() => {}); } latir(); }, 45000);
  dejar = alCambiar(sacar);
  document.addEventListener('visibilitychange', quedarDespierta);
  quedarDespierta(); sacar();
}
function cortada() { linea = null; if (aparato) { poner({ conexion: 'cortada' }); latir(); } }
function soltar(avisa) {
  const d = aparato, l = linea; aparato = null; linea = null;
  clearInterval(reloj); dejar?.(); despierta?.release().catch(() => {}); document.removeEventListener('visibilitychange', quedarDespierta);
  d?.removeEventListener('gattserverdisconnected', cortada); l?.cerrar();
  poner({ conexion: 'no', error: '' });
  if (avisa) latir();
}
// Una etiqueta por cada fuerza, con su letra, para elegir mirando el papel.
export async function probarFuerzas() {
  if (ocupado || !linea) throw new Error('La impresora está ocupada. Esperá a que termine.');
  ocupado = true;
  try {
    for (const letra of Object.keys(PRUEBAS)) {
      const c = await dibujar([{ etiqueta: 'TM-00000', nombre: `Prueba ${letra}`, lugar: '', n: 1 }]);
      await linea.imprimir(c.getContext('2d').getImageData(0, 0, c.width, c.height), letra);
    }
  } finally { ocupado = false; sacar(); }
}
export const conectarImpresora = async () => empezar(await elegir());
export const soltarImpresora = () => { anotar(''); soltar(true); };
// Al volver a abrir la app en el equipo fijo, si Chrome la recuerda, se conecta sola.
export async function retomar() {
  const n = hayBluetooth() && nombreGuardado();
  const d = n && !aparato && await recordada(n);
  if (d) await empezar(d).catch(console.error);
}

export async function pedirImpresion(items) {
  const id = nuevoId('impresiones');
  await aplicar([{ set: `impresiones/${id}`, datos: { items, estado: 'espera', error: '', pedido: new Date().toISOString(), user: leer().sesion?.name || '' } }]);
  return id;
}
export const reintentar = id => cambiar(id, { estado: 'espera', error: '', pedido: new Date().toISOString() });
export const descartar = id => aplicar([{ borrar: `impresiones/${id}` }]);

// Cómo está el equipo fijo visto desde cualquier teléfono: '' si nunca se usó, 'apagado', 'sin impresora' o 'listo'.
export function useEquipo(impresiones) {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setAhora(Date.now()), 20000); return () => clearInterval(t); }, []);
  const e = impresiones.find(x => x.id === EQUIPO);
  if (!e) return '';
  return ahora - aFecha(e.latido) > 3 * 60000 ? 'apagado' : e.lista ? 'listo' : 'sin impresora';
}
export const trabajos = impresiones => impresiones.filter(x => x.id !== EQUIPO);
