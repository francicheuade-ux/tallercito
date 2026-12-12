import { useMemo, useState } from 'react';
import { useDatos } from '../datos';
import { Icono, ir } from '../componentes/base';
import { buscar, bajo } from '../util';

export default function Stock() {
  const { inventory, categories } = useDatos();
  const [q, setQ] = useState('');
  const [filtro, setFiltro] = useState('todo');

  const ordenados = useMemo(() => [...inventory].sort((a, b) => Number(bajo(b)) - Number(bajo(a)) || (a.name || '').localeCompare(b.name || '')), [inventory]);
  const porReponer = inventory.filter(bajo);
  const lista = ordenados
    .filter(p => filtro === 'todo' || (filtro === 'reponer' && bajo(p)) || p.categoryId === filtro)
    .filter(p => buscar(q, p.name, p.sku, p.barcode, p.location, p.description, p.supplier));
  const usadas = categories.filter(c => inventory.some(p => p.categoryId === c.id));

  return (
    <section aria-label="Stock">
      <div className="encabezado">
        <div><h1>Stock</h1><p>{inventory.length} repuestos{usadas.length ? ` en ${usadas.length} categorías` : ''}</p></div>
        <button className="btn principal" onClick={() => ir('producto', 'nuevo')}><Icono n="mas" chico />Nuevo</button>
      </div>
      <label className="buscador">
        <Icono n="lupa" chico />
        <input type="search" placeholder="Nombre, código o ubicación" aria-label="Buscar repuesto" value={q} onChange={e => setQ(e.target.value)} />
      </label>
      <div className="filtros" role="group" aria-label="Filtrar stock">
        <button className="chip" aria-pressed={filtro === 'todo'} onClick={() => setFiltro('todo')}>Todo</button>
        <button className="chip" aria-pressed={filtro === 'reponer'} onClick={() => setFiltro('reponer')}>Por reponer ({porReponer.length})</button>
        {usadas.map(c => <button key={c.id} className="chip" aria-pressed={filtro === c.id} onClick={() => setFiltro(c.id)}>{c.name}</button>)}
      </div>
      {porReponer.length > 0 && filtro !== 'reponer' && (
        <button className="aviso" style={{ width: '100%', textAlign: 'left' }} onClick={() => setFiltro('reponer')}>
          <Icono n="alerta" chico />{porReponer.length === 1 ? '1 repuesto está' : `${porReponer.length} repuestos están`} en el mínimo o por debajo
        </button>
      )}
      <div className="lista">
        {lista.length ? lista.map(p => (
          <button key={p.id} className={`renglon ${bajo(p) ? 'bajo' : ''}`} onClick={() => ir('producto', p.id)}>
            <span className="cajon">{p.location && p.location.length <= 4 ? p.location : <Icono n="caja" chico />}</span>
            <span className="cuerpo">
              <span className="titulo" style={{ display: 'block' }}>{p.name}</span>
              <span className="detalle">{[p.location && p.location.length > 4 && p.location, p.description, p.supplier].filter(Boolean).join('. ') || p.sku}</span>
            </span>
            <span className="lado"><span className="existencia num">{p.quantity ?? 0}<small>mín. {p.minStock ?? 0}</small></span></span>
          </button>
        )) : <div className="vacio"><p>{q ? 'Ningún repuesto coincide.' : 'No hay repuestos acá.'}</p></div>}
      </div>
    </section>
  );
}
