// Estado de la app: una sola copia en memoria, sincronizada con Firestore.
// Cada pantalla se suscribe solo a lo que usa, así un cambio no redibuja todo.
import { useSyncExternalStore } from 'react';

export const TABLAS = ['repairs', 'budgets', 'clients', 'vehicles', 'inventory', 'categories', 'stock_history', 'purchases', 'expenses', 'suppliers', 'appointments', 'jobs', 'diagramas', 'modelos', 'aprobaciones', 'impresiones'];
// Con estas ya se puede mostrar la primera pantalla.
const BASICAS = ['repairs', 'clients', 'config'];

const leerSesion = () => { try { return JSON.parse(localStorage.getItem('tm_session')); } catch { return null; } };

const guardado = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const guardar = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch { /* sin guardar */ } };

let estado = {
  ...Object.fromEntries(TABLAS.map(t => [t, []])),
  config: {}, cargadas: {}, sesion: leerSesion(), error: '',
  // Modo mecánico: es de este equipo. En la tablet del taller, `mecanico` es quien la está usando.
  modo: guardado('tm_modo'), mecanico: guardado('tm_mecanico'),
};
const oyentes = new Set();
export const leer = () => estado;
export const poner = cambios => { estado = { ...estado, ...cambios }; oyentes.forEach(f => f()); };
export const alCambiar = f => { oyentes.add(f); return () => oyentes.delete(f); };

export const useDato = clave => useSyncExternalStore(alCambiar, () => estado[clave]);
export const useListo = () => useSyncExternalStore(alCambiar, () => BASICAS.every(t => estado.cargadas[t]));

// ── Valores especiales que resuelve la base ──
export const AHORA = { __op: 'ahora' };
export const sumar = n => ({ __op: 'sumar', n });
export const agregar = (...v) => ({ __op: 'agregar', v });
export const quitar = (...v) => ({ __op: 'quitar', v });

let motor;
export const nuevoId = tabla => motor.nuevoId(tabla);
export const leerFotos = id => motor.leerFotos(id);

// Aplica varios cambios juntos: o entran todos o no entra ninguno.
// ops: { set|update|borrar: 'tabla/id', datos }. contador: suma uno y se lo pasa a ops(n).
export const aplicar = (ops, contador) => motor.aplicar(ops, contador);

export const demo = import.meta.env.DEV && new URLSearchParams(location.search).has('demo');
export const iniciar = async () => {
  motor = await (demo ? import('./motor-demo.js') : import('./motor-firebase.js'));
  motor.conectar();
};

export const elegirMecanico = mecanico => { guardar('tm_mecanico', mecanico); poner({ mecanico }); };
export const ponerModo = modo => { guardar('tm_modo', modo); elegirMecanico(''); poner({ modo }); };

// ── Sesión ──
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
export async function cifrarClave(clave, sal = hex(crypto.getRandomValues(new Uint8Array(16)))) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(clave), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(sal), iterations: 150000 }, k, 256);
  return `${sal}:${hex(bits)}`;
}

export async function ingresar(usuario, clave) {
  const u = (estado.config.tallerUsers || []).find(x => x.username?.toLowerCase() === usuario.trim().toLowerCase());
  if (!u) return false;
  // Usuarios viejos: clave sin cifrar. Los que se crean o cambian ahora van cifrados.
  const ok = u.clave ? (await cifrarClave(clave.trim(), u.clave.split(':')[0])) === u.clave : !!u.password && u.password === clave.trim();
  if (!ok) return false;
  const sesion = { id: u.id, name: u.name, username: u.username, role: u.role };
  localStorage.setItem('tm_session', JSON.stringify(sesion));
  poner({ sesion });
  return true;
}
export const salir = () => { localStorage.removeItem('tm_session'); poner({ sesion: null }); };
