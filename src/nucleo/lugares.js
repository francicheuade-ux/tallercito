// Muebles y estantes. El repuesto guarda el nombre del lugar; el código del QR queda aparte, en config.lugares
// ({ código: nombre }), así se le puede cambiar el nombre al lugar sin volver a imprimir la etiqueta.
const limpio = t => String(t ?? '').trim().replace(/\s+/g, ' ');
const clave = t => limpio(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\s]/g, '');
export const mismoLugar = (a, b) => clave(a) === clave(b);

// Los que tienen etiqueta y los que ya estaban escritos en algún repuesto.
export function lugaresDe(inventory, config) {
  const m = new Map();
  const sumar = (nombre, codigo) => {
    const k = clave(nombre);
    if (!k) return null;
    if (!m.has(k)) m.set(k, { nombre: limpio(nombre), codigo: '', items: [] });
    const l = m.get(k);
    if (codigo && !l.codigo) l.codigo = codigo;
    return l;
  };
  Object.entries(config.lugares || {}).sort(([a], [b]) => a.localeCompare(b)).forEach(([c, n]) => sumar(n, c));
  inventory.forEach(p => sumar(p.location)?.items.push(p));
  return [...m.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true }));
}
// El nombre tal como ya está anotado, para que «estante 3» y «Estante 3» no sean dos lugares.
export const nombreLugar = (t, lugares) => lugares.find(l => mismoLugar(l.nombre, t))?.nombre || limpio(t);

const sinGuion = c => String(c).toUpperCase().replace(/[^A-Z0-9]/g, '');
export const esCodigoLugar = c => /^LG\d{5}$/.test(sinGuion(c)) && String(c).trim().length <= 8;
export const lugarDeCodigo = (config, c) => Object.entries(config.lugares || {}).find(([k, n]) => n && sinGuion(k) === sinGuion(c))?.[1] || '';

export const TOPE_ESTANTES = 30;
export const estantesDe = (mueble, n) => (n > 0 ? Array.from({ length: Math.min(n, TOPE_ESTANTES) }, (_, i) => `${limpio(mueble)}, estante ${i + 1}`) : [limpio(mueble)]);
export const cuantosTxt = n => (n === 1 ? '1 repuesto' : n ? `${n} repuestos` : 'Vacío');
