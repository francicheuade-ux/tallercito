import { useState } from 'react';
import { ChevronUp, ChevronDown } from 'lucide-react';
import { ir, useHash } from './ruta';

// Tabla para la compu. columnas: { id, t, ver, valor, num, extra }.
// "extra" se oculta cuando hay un detalle abierto al lado. "valor" permite ordenar.
export default function Tabla({ filas, columnas, abrir, inicial }) {
  const [orden, setOrden] = useState(inicial || null);
  const hash = useHash();
  const col = orden && columnas.find(c => c.id === orden.id);
  const lista = !col ? filas : [...filas].sort((a, b) => {
    const x = col.valor(a) ?? '', y = col.valor(b) ?? '';
    return (typeof x === 'string' ? x.localeCompare(String(y), 'es', { numeric: true }) : x - y) * orden.dir;
  });
  const ordenar = c => setOrden(o => (o?.id === c.id ? { id: c.id, dir: -o.dir } : { id: c.id, dir: c.num ? -1 : 1 }));
  const clase = c => [c.num && 'num', c.extra && 'extra'].filter(Boolean).join(' ');
  return (
    <div className="tabla">
      <table>
        <thead><tr>{columnas.map(c => (
          <th key={c.id} className={clase(c)} aria-sort={orden?.id === c.id ? (orden.dir > 0 ? 'ascending' : 'descending') : undefined}>
            {c.valor ? <button onClick={() => ordenar(c)}>{c.t}{orden?.id === c.id && (orden.dir > 0 ? <ChevronUp /> : <ChevronDown />)}</button> : c.t}
          </th>))}</tr></thead>
        <tbody>{lista.map(x => {
          const ruta = abrir(x);
          const elegida = hash === '#/' + ruta.join('/');
          return (
            <tr key={x.id} data-fila aria-selected={elegida} tabIndex={0} onClick={() => ir(...ruta)} onKeyDown={e => { if (e.key === 'Enter' && e.target === e.currentTarget) ir(...ruta); }}>
              {columnas.map(c => <td key={c.id} className={clase(c)}>{c.ver(x)}</td>)}
            </tr>
          );
        })}</tbody>
      </table>
    </div>
  );
}
