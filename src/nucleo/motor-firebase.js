import { onSnapshot, writeBatch, runTransaction, serverTimestamp, increment, arrayUnion, arrayRemove, doc, query, where, getDocs } from 'firebase/firestore';
import { signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { db, auth, col, docDe, configRef } from './firebase';
import { TABLAS, leer, poner } from './almacen';

export const nuevoId = tabla => doc(col(tabla)).id;

export function conectar() {
  let abierto = false;
  onAuthStateChanged(auth, u => {
    if (!u) { signInAnonymously(auth).catch(() => poner({ error: 'conexion' })); return; }
    if (abierto) return;
    abierto = true;
    const cargada = t => ({ cargadas: { ...leer().cargadas, [t]: true } });
    TABLAS.forEach(t => onSnapshot(col(t), snap => {
      poner({ [t]: snap.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) })), ...cargada(t), error: '' });
    }, e => { console.error(t, e); poner({ ...cargada(t), error: 'datos' }); }));
    onSnapshot(configRef, snap => {
      // Sin copia local todavía: esperar la respuesta del servidor.
      if (!snap.exists() && snap.metadata.fromCache) return;
      poner({ config: snap.data() || {}, ...cargada('config') });
    }, e => { console.error(e); poner({ error: 'datos' }); });
  });
}

const valor = v => {
  if (v?.__op === 'ahora') return serverTimestamp();
  if (v?.__op === 'sumar') return increment(v.n);
  if (v?.__op === 'agregar') return arrayUnion(...v.v);
  if (v?.__op === 'quitar') return arrayRemove(...v.v);
  return v;
};
const traducir = datos => Object.fromEntries(Object.entries(datos).filter(([, v]) => v !== undefined).map(([k, v]) => [k, valor(v)]));

function escribir(w, ops) {
  ops.forEach(o => {
    const ruta = o.set || o.update || o.borrar;
    const ref = ruta === 'config' ? configRef : docDe(...ruta.split('/'));
    if (o.borrar) w.delete(ref);
    else if (o.update) w.update(ref, traducir(o.datos));
    else w.set(ref, traducir(o.datos), { merge: ruta === 'config' });
  });
}

export async function aplicar(ops, contador) {
  if (contador && navigator.onLine) {
    return runTransaction(db, async tx => {
      const snap = await tx.get(configRef);
      const n = ((snap.exists() && snap.data()[contador]) || 0) + 1;
      escribir(tx, ops(n));
      tx.set(configRef, { [contador]: n }, { merge: true });
      return n;
    });
  }
  const lote = writeBatch(db);
  let n;
  if (contador) {
    // Sin señal: numera con la última cuenta conocida.
    n = (leer().config[contador] || 0) + 1;
    escribir(lote, ops(n));
    lote.set(configRef, { [contador]: increment(1) }, { merge: true });
  } else escribir(lote, ops);
  // El cambio ya se ve en pantalla; no se espera al servidor si la señal es mala.
  const envio = lote.commit();
  let tarde = false;
  await Promise.race([envio, new Promise(r => setTimeout(() => { tarde = true; r(); }, 1500))]);
  if (tarde) envio.catch(e => { console.error(e); window.dispatchEvent(new CustomEvent('tallercito:fallo')); });
  return n;
}

export async function leerFotos(repairId) {
  const s = await getDocs(query(col('photos'), where('repairId', '==', repairId)));
  return s.docs.map(d => ({ id: d.id, ...d.data() }));
}
