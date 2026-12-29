import { useState } from 'react';
import { ScanLine, Trash2, QrCode } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { guardarProducto, guardarCategoria, ajustarStock, borrar } from '../nucleo/acciones';
import { aFecha, bajo, fechaCorta, num, plata, codigoDe } from '../nucleo/reglas';
import { Cabecera, Campo, Plata, Contador, Boton, Confirmar, Vacio, Estado } from '../ui/piezas';
import { escanear, hacer, avisar } from '../ui/avisos';
import { lugaresDe, nombreLugar } from '../nucleo/lugares';
import HojaEtiquetas from '../ui/HojaEtiquetas';
import { ir, reemplazar } from '../ui/ruta';

export default function Producto({ id }) {
  const inventory = useDato('inventory'), config = useDato('config'), p = inventory.find(x => x.id === id);
  const historia = useDato('stock_history').filter(m => m.productId === id).sort((a, b) => aFecha(b.date) - aFecha(a.date));
  const [real, setReal] = useState(null);
  const [borrando, setBorrando] = useState(false);
  const [etiquetas, setEtiquetas] = useState(null);
  if (id === 'nuevo') return <div className="angosta"><Cabecera titulo="Nuevo repuesto" atras={['stock']} /><section className="panel"><FormProducto p={{}} /></section></div>;
  if (!p) return <Vacio titulo="Este repuesto ya no existe"><button className="btn" onClick={() => reemplazar('stock')}>Ver stock</button></Vacio>;
  const hay = Number(p.quantity) || 0, contado = real ?? hay;
  return (
    <>
      <Cabecera titulo={p.name} detalle={p.location && `En ${p.location}`} atras={['stock']} />
      <div className="dos">
        <section className="panel"><h2>Datos</h2><FormProducto p={p} /></section>
        <div className="pila">
          <section className="panel">
            <div className="titulo-panel"><h2>Cantidad: {hay}</h2>{bajo(p) && <Estado tipo="rojo">Reponer</Estado>}</div>
            <div className="botones" style={{ alignItems: 'center' }}><Contador valor={contado} cambiar={setReal} etiqueta="unidades" />
              {contado !== hay && <Boton className="btn primario" alTocar={() => ajustarStock(id, contado - hay, 'Ajuste a mano')} exito="Cantidad corregida" luego={() => setReal(null)}>Dejar en {contado}</Boton>}</div>
            {p.location?.trim() && <button className="enlace" style={{ marginTop: 8 }} onClick={() => ir('lugar', nombreLugar(p.location, lugaresDe(inventory, config)))}>Ver todo lo que hay en {p.location.trim()}</button>}
          </section>
          <section className="panel">
            <h2>Etiqueta{p.etiqueta && `: ${p.etiqueta}`}</h2>
            <p className="suave" style={{ marginBottom: 12 }}>{p.etiqueta ? 'Pegala en la caja o en el cajón y escaneala como cualquier código.' : 'Le crea un código QR propio, para pegar en la caja o en el cajón.'}</p>
            <button className="btn" onClick={() => setEtiquetas([{ id, n: 1 }])}><QrCode />{p.etiqueta ? 'Imprimir etiqueta' : 'Crear etiqueta'}</button>
          </section>
          {historia.length > 0 && <section className="panel"><h2>Movimientos</h2><div className="renglones">{historia.slice(0, 15).map(m => <div key={m.id}><span>{m.reason || 'Movimiento'}<span className="d">{[fechaCorta(m.date), m.user].filter(Boolean).join(', ')}</span></span><span className={m.delta > 0 ? 'positivo' : ''}>{m.delta > 0 ? '+' : ''}{m.delta}</span></div>)}</div></section>}
          <button className="enlace rojo" style={{ justifySelf: 'center' }} onClick={() => setBorrando(true)}><Trash2 />Borrar repuesto</button>
        </div>
      </div>
      <HojaEtiquetas pedido={etiquetas} cerrar={() => setEtiquetas(null)} />
      <Confirmar abierta={borrando} cerrar={() => setBorrando(false)} titulo={`¿Borrar ${p.name}?`} texto="Se borra del stock para siempre. Las órdenes donde se usó no cambian." boton="Borrar repuesto" accion={() => borrar('inventory', id)} exito="Repuesto borrado" luego={() => reemplazar('stock')} />
    </>
  );
}

function FormProducto({ p }) {
  const inventory = useDato('inventory'), categories = useDato('categories'), suppliers = useDato('suppliers'), lugares = lugaresDe(inventory, useDato('config'));
  const [f, setF] = useState({ name: p.name || '', barcode: p.barcode || p.sku || '', location: p.location || '', cost: p.cost || '', salePrice: p.salePrice || '', minStock: p.minStock ?? 1, quantity: 1, supplier: p.supplier || '', categoria: categories.find(c => c.id === p.categoryId)?.name || '', description: p.description || '' });
  const pon = k => e => setF({ ...f, [k]: e.target.value });
  const costo = num(f.cost), venta = num(f.salePrice);
  const enviar = async e => {
    e.preventDefault();
    const repetido = f.barcode.trim() && codigoDe(inventory, f.barcode.trim());
    if (repetido && repetido.id !== p.id) { avisar(`Ese código ya es de ${repetido.name}`, 'error'); return; }
    const id = await hacer(async () => {
      const { categoria, quantity, ...datos } = f;
      const c = categoria.trim();
      const categoryId = !c ? '' : categories.find(x => x.name.toLowerCase() === c.toLowerCase())?.id || await guardarCategoria({ name: c });
      return guardarProducto({ ...(p.id ? { id: p.id } : { sku: f.barcode.trim(), quantity }), ...datos, name: f.name.trim(), location: nombreLugar(f.location, lugares), barcode: f.barcode.trim(), categoryId });
    }, 'Repuesto guardado');
    if (id && !p.id) reemplazar('producto', id);
  };
  return (
    <form className="formulario" onSubmit={enviar}>
      <Campo etiqueta="Nombre"><input value={f.name} onChange={pon('name')} required pattern=".*\S.*" /></Campo>
      <Campo etiqueta="Código de barras de fábrica" ayuda={p.id ? '' : 'Si no trae, dejalo vacío: después le imprimís una etiqueta.'}><span className="con-boton"><input value={f.barcode} onChange={pon('barcode')} autoComplete="off" /><button type="button" className="btn gris" onClick={() => escanear({ alCodigo: barcode => setF(x => ({ ...x, barcode })) })} aria-label="Escanear código"><ScanLine /></button></span></Campo>
      <div className="par"><Campo etiqueta="Costo"><Plata valor={f.cost} cambiar={cost => setF({ ...f, cost })} /></Campo><Campo etiqueta="Precio de venta" ayuda={costo > 0 && venta > 0 ? `${Math.round((venta / costo - 1) * 100)}% sobre el costo` : ''}><Plata valor={f.salePrice} cambiar={salePrice => setF({ ...f, salePrice })} /></Campo></div>
      {costo > 0 && !venta && <div className="opciones">{[30, 50, 80, 100].map(m => <button type="button" key={m} onClick={() => setF({ ...f, salePrice: String(Math.round(costo * (1 + m / 100))) })}>+{m}%: {plata(costo * (1 + m / 100))}</button>)}</div>}
      <div className="par">{!p.id && <Campo etiqueta="Cantidad"><input inputMode="numeric" value={f.quantity} onChange={pon('quantity')} /></Campo>}<Campo etiqueta="Avisar cuando queden"><input inputMode="numeric" value={f.minStock} onChange={pon('minStock')} /></Campo></div>
      <Campo etiqueta="Dónde está"><span className="con-boton"><input value={f.location} onChange={pon('location')} placeholder="Estante 3" list="lugares" autoComplete="off" /><button type="button" className="btn gris" onClick={() => escanear({ alLugar: location => setF(x => ({ ...x, location })) })} aria-label="Escanear el estante"><ScanLine /></button></span></Campo>
      <div className="par">
        <Campo etiqueta="Categoría"><input value={f.categoria} onChange={pon('categoria')} list="categorias" autoComplete="off" /></Campo>
        <Campo etiqueta="Proveedor"><input value={f.supplier} onChange={pon('supplier')} list="proveedores" autoComplete="off" /></Campo>
      </div>
      <datalist id="lugares">{lugares.map(l => <option key={l.nombre} value={l.nombre} />)}</datalist>
      <datalist id="categorias">{categories.map(c => <option key={c.id} value={c.name} />)}</datalist>
      <datalist id="proveedores">{[...new Set([...suppliers.map(s => s.name), ...inventory.map(x => x.supplier)])].filter(Boolean).map(s => <option key={s} value={s} />)}</datalist>
      <Campo etiqueta="Notas"><textarea style={{ minHeight: 60 }} rows={2} value={f.description} onChange={pon('description')} /></Campo>
      <button className="btn primario">Guardar repuesto</button>
    </form>
  );
}
