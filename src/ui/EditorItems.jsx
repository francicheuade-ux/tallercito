import { useState } from 'react';
import { Plus, ScanLine, Trash2 } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { buscar, num, plata, codigoDe } from '../nucleo/reglas';
import { Contador, Plata } from './piezas';
import { escanear, avisar } from './avisos';


// Lista de repuestos con buscador del stock. En compras el precio es el costo.
export default function EditorItems({ items, cambiar, compra, sinPrecio }) {
  const inventory = useDato('inventory');
  const [q, setQ] = useState('');
  const hallados = q.trim() ? inventory.filter(p => buscar(q, p.name, p.sku, p.barcode, p.etiqueta, p.location, p.description)).slice(0, 6) : [];
  const precio = p => (compra ? p.cost : p.salePrice || p.cost) || '';

  const sumarProducto = p => {
    const i = items.findIndex(x => x.id === p.id);
    cambiar(i >= 0 ? items.map((x, j) => (j === i ? { ...x, qty: num(x.qty) + 1 } : x)) : [...items, { id: p.id, name: p.name, qty: 1, cost: precio(p) }]);
    setQ('');
  };
  const editar = (i, c) => cambiar(items.map((x, j) => (j === i ? { ...x, ...c } : x)));
  const leer = () => escanear({ alCodigo: c => {
    const p = codigoDe(inventory, c);
    if (p) sumarProducto(p); else if (compra) cambiar([...items, { name: '', barcode: c, qty: 1, cost: '' }]); else avisar('Ese código no está en tu stock', 'error');
  } });

  return (
    <div className="items">
      {items.map((it, i) => (
        <div className="item" key={it.id || `libre${i}`}>
          <div className="arriba">
            {it.id ? <span>{it.name}</span> : <input className="nombre" value={it.name} onChange={e => editar(i, { name: e.target.value })} placeholder="Nombre del repuesto" aria-label="Nombre del repuesto" />}
            <button type="button" className="icono-btn" onClick={() => cambiar(items.filter((_, j) => j !== i))} aria-label={`Quitar ${it.name}`}><Trash2 /></button>
          </div>
          <div className="abajo">
            <Contador valor={num(it.qty)} min={1} cambiar={qty => editar(i, { qty })} etiqueta={it.name} />
            {!sinPrecio && <Plata valor={it.cost} cambiar={cost => editar(i, { cost, de: '' })} placeholder={compra ? 'Costo' : 'Precio'} aria-label={`${compra ? 'Costo' : 'Precio'} por unidad de ${it.name}`} />}
            {!sinPrecio && num(it.qty) > 1 && <span className="suave chica">{plata(num(it.qty) * num(it.cost))}</span>}
          </div>
          {!sinPrecio && it.de && num(it.cost) > 0 && <span className="de-donde">{it.de}</span>}
        </div>
      ))}
      <div className="campo" style={{ marginTop: items.length ? 6 : 0 }}>
        <div className="con-boton">
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Agregar repuesto" aria-label="Buscar repuesto" autoComplete="off"
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (hallados[0]) sumarProducto(hallados[0]); } }} />
          <button type="button" className="btn gris" onClick={leer} aria-label="Escanear repuesto"><ScanLine /></button>
        </div>
      </div>
      {q.trim() && (
        <div className="sugerencias" style={{ marginTop: 6 }}>
          {hallados.map(p => (
            <button type="button" className="fila" key={p.id} onClick={() => sumarProducto(p)}>
              <span className="medio"><span className="t">{p.name}</span><span className="d">{Number(p.quantity) > 0 ? `Quedan ${p.quantity}` : 'Sin stock'}{p.location && `, en ${p.location}`}</span></span>
              <span className="fin">{!sinPrecio && precio(p) ? plata(precio(p)) : ''}</span>
            </button>
          ))}
          <button type="button" className="fila" onClick={() => { cambiar([...items, { name: q.trim(), qty: 1, cost: '' }]); setQ(''); }}><Plus /><span className="medio">{compra ? 'Repuesto nuevo' : 'Agregar sin stock'}: <b>{q.trim()}</b></span></button>
        </div>
      )}
    </div>
  );
}
