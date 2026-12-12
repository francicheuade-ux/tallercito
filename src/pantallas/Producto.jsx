import { useState } from 'react';
import { useDatos } from '../datos';
import { Icono, Hoja, Campo, Contador, ir, volver, useAviso } from '../componentes/base';
import { plata, fechaCorta, bajo } from '../util';
import { NoEncontrado } from './Trabajo';

export default function Producto({ id }) {
  const d = useDatos();
  const avisar = useAviso();
  const [hoja, setHoja] = useState(null);
  const [delta, setDelta] = useState(1);

  if (id === 'nuevo') {
    return (
      <section aria-label="Repuesto nuevo">
        <button className="volver" onClick={() => volver('stock')}><Icono n="atras" chico />Volver</button>
        <div className="encabezado"><div><h1>Repuesto nuevo</h1></div></div>
        <div className="bloque" style={{ maxWidth: 640 }}>
          <FormProducto alGuardar={async p => { const nuevo = await d.guardarProducto(p); avisar('Repuesto guardado'); ir('producto', nuevo); }} />
        </div>
      </section>
    );
  }

  const p = d.inventory.find(x => x.id === id);
  if (!p) return <NoEncontrado />;
  const categoria = d.categories.find(c => c.id === p.categoryId);
  const historial = d.stock_history.filter(h => h.productId === p.id).sort((a, b) => (b.date?.seconds || 0) - (a.date?.seconds || 0)).slice(0, 12);

  const ajustar = async signo => {
    await d.ajustarStock(p.id, signo * delta, signo > 0 ? 'Ingreso manual' : 'Salida manual');
    avisar(signo > 0 ? `Sumaste ${delta}` : `Descontaste ${delta}`);
    setDelta(1);
  };

  return (
    <section aria-label={p.name}>
      <button className="volver" onClick={() => ir('stock')}><Icono n="atras" chico />Stock</button>
      <div className="encabezado">
        <div><h1>{p.name}</h1><p>{[categoria?.name, p.location && `Ubicación ${p.location}`, p.sku].filter(Boolean).join('. ')}</p></div>
        <button className="btn secundario" onClick={() => setHoja('editar')}><Icono n="lapiz" chico />Editar</button>
      </div>
      <div className="ficha">
        <div className="bloque">
          <h2>Cuántos hay</h2>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12, marginBottom: 14 }} className={bajo(p) ? 'bajo' : ''}>
            <span className="existencia num" style={{ fontSize: 48 }}>{p.quantity ?? 0}</span>
            <span className="nota" style={{ paddingBottom: 6 }}>{bajo(p) ? `Hay que reponer: el mínimo es ${p.minStock ?? 0}.` : `Mínimo ${p.minStock ?? 0}.`}</span>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <Contador valor={delta} cambiar={setDelta} min={1} etiqueta="unidades" />
            <button className="btn secundario" onClick={() => ajustar(1)}>Sumar {delta}</button>
            <button className="btn secundario" onClick={() => ajustar(-1)} disabled={!p.quantity}>Descontar {delta}</button>
          </div>
        </div>
        <div className="bloque">
          <h2>Datos</h2>
          <div className="dato"><span>Precio de venta</span><strong className="num">{plata(p.salePrice || p.cost)}</strong></div>
          <div className="dato"><span>Costo</span><span className="num">{plata(p.cost)}</span></div>
          {p.supplier && <div className="dato"><span>Proveedor</span><span>{p.supplier}{p.supplierPhone ? `, ${p.supplierPhone}` : ''}</span></div>}
          {p.barcode && <div className="dato"><span>Código de barras</span><span className="num">{p.barcode}</span></div>}
          {p.description && <p className="nota" style={{ marginTop: 8 }}>{p.description}</p>}
        </div>
        <div className="bloque ancho">
          <h2>Movimientos</h2>
          {historial.length ? (
            <ul className="pagos" style={{ marginTop: 0 }}>
              {historial.map(h => <li key={h.id}><span>{fechaCorta(h.date)}, {h.reason}{h.user ? ` (${h.user})` : ''}</span><span className="num" style={{ color: h.delta > 0 ? 'var(--verde)' : 'var(--grafito)', fontWeight: 600 }}>{h.delta > 0 ? '+' : ''}{h.delta}</span></li>)}
            </ul>
          ) : <p className="nota">Todavía no tuvo movimientos.</p>}
        </div>
      </div>
      <Hoja abierta={hoja === 'editar'} alCerrar={() => setHoja(null)} titulo="Editar repuesto">
        <FormProducto inicial={p} alGuardar={async x => { await d.guardarProducto({ ...x, id: p.id }); setHoja(null); avisar('Repuesto actualizado'); }}
          alBorrar={async () => { await d.borrar('inventory', p.id); avisar('Repuesto borrado'); ir('stock'); }} />
      </Hoja>
    </section>
  );
}

function FormProducto({ inicial = {}, alGuardar, alBorrar }) {
  const { categories, crearCategoria } = useDatos();
  const [f, setF] = useState({ name: '', sku: '', barcode: '', location: '', quantity: 0, minStock: 1, cost: '', salePrice: '', categoryId: '', supplier: '', supplierPhone: '', description: '', ...inicial });
  const [error, setError] = useState('');
  const [nuevaCat, setNuevaCat] = useState('');
  const [borrar, setBorrar] = useState(false);
  const set = (k, v) => { setF(x => ({ ...x, [k]: v })); setError(''); };
  const enviar = async e => {
    e.preventDefault();
    if (!f.name.trim()) { setError('Poné el nombre del repuesto.'); return; }
    let categoryId = f.categoryId;
    if (categoryId === '__nueva' && nuevaCat.trim()) categoryId = await crearCategoria(nuevaCat.trim());
    if (categoryId === '__nueva') categoryId = '';
    const resto = { ...f }; delete resto.id; delete resto.createdAt;
    alGuardar({ ...resto, name: f.name.trim(), categoryId });
  };
  return (
    <form className="formulario" onSubmit={enviar} noValidate>
      <Campo etiqueta="Nombre" error={error}><input value={f.name} onChange={e => set('name', e.target.value)} placeholder="Pastillas de freno delanteras" /></Campo>
      <div className="fila-campos">
        <Campo etiqueta="Ubicación"><input value={f.location} onChange={e => set('location', e.target.value)} placeholder="B3" /></Campo>
        <Campo etiqueta="Categoría">
          <select value={f.categoryId} onChange={e => set('categoryId', e.target.value)}>
            <option value="">Sin categoría</option>
            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            <option value="__nueva">Nueva categoría…</option>
          </select>
        </Campo>
      </div>
      {f.categoryId === '__nueva' && <Campo etiqueta="Nombre de la categoría"><input value={nuevaCat} onChange={e => setNuevaCat(e.target.value)} placeholder="Frenos" /></Campo>}
      <div className="fila-campos">
        <Campo etiqueta="Cantidad"><input inputMode="numeric" value={f.quantity} onChange={e => set('quantity', e.target.value)} /></Campo>
        <Campo etiqueta="Mínimo" ayuda="Avisa al llegar acá."><input inputMode="numeric" value={f.minStock} onChange={e => set('minStock', e.target.value)} /></Campo>
      </div>
      <div className="fila-campos">
        <Campo etiqueta="Costo"><input inputMode="decimal" value={f.cost} onChange={e => set('cost', e.target.value)} placeholder="$" /></Campo>
        <Campo etiqueta="Precio de venta"><input inputMode="decimal" value={f.salePrice} onChange={e => set('salePrice', e.target.value)} placeholder="$" /></Campo>
      </div>
      <div className="fila-campos">
        <Campo etiqueta="Código de barras"><input value={f.barcode} onChange={e => set('barcode', e.target.value)} /></Campo>
        <Campo etiqueta="Código interno"><input value={f.sku} onChange={e => set('sku', e.target.value)} /></Campo>
      </div>
      <div className="fila-campos">
        <Campo etiqueta="Proveedor"><input value={f.supplier} onChange={e => set('supplier', e.target.value)} /></Campo>
        <Campo etiqueta="Teléfono del proveedor"><input type="tel" value={f.supplierPhone} onChange={e => set('supplierPhone', e.target.value)} /></Campo>
      </div>
      <Campo etiqueta="Descripción"><textarea value={f.description} onChange={e => set('description', e.target.value)} placeholder="Marca, para qué vehículos sirve…" /></Campo>
      <button className="btn principal" type="submit">Guardar repuesto</button>
      {alBorrar && (borrar
        ? <div className="pie-form"><span className="nota" style={{ marginRight: 'auto' }}>¿Seguro? No se puede deshacer.</span><button type="button" className="btn tenue" onClick={() => setBorrar(false)}>Cancelar</button><button type="button" className="btn peligro" onClick={alBorrar}>Borrar repuesto</button></div>
        : <button type="button" className="btn tenue" onClick={() => setBorrar(true)}>Borrar repuesto</button>)}
    </form>
  );
}
