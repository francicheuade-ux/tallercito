import { useState } from 'react';
import { Trash2, QrCode } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { crearCompra, pagarCompra, borrarCompra } from '../nucleo/acciones';
import { lista, medioInicial } from '../nucleo/config';
import { COMPROBANTES, fechaLarga, hoyISO, ivaDe, num, plata, totalItems, itemsLimpios } from '../nucleo/reglas';
import { Cabecera, Campo, Plata, Boton, Confirmar, Vacio, Estado, Hoja } from '../ui/piezas';
import { guardarLlegada, leerLlegada } from '../nucleo/llegada';
import EditorItems from '../ui/EditorItems';
import { hacer, avisar } from '../ui/avisos';
import HojaEtiquetas from '../ui/HojaEtiquetas';
import { reemplazar } from '../ui/ruta';

export default function Compra({ id }) {
  const c = useDato('purchases').find(x => x.id === id);
  const [hoja, setHoja] = useState('');
  const [etiquetas, setEtiquetas] = useState(null);
  const inventory = useDato('inventory');
  if (id === 'nueva') return <Nueva />;
  if (!c) return <Vacio titulo="Esta compra ya no existe"><button className="btn" onClick={() => reemplazar('compras')}>Ver compras</button></Vacio>;
  const cerrar = () => setHoja('');
  const conEtiqueta = (c.items || []).filter(it => inventory.some(p => p.id === it.id));
  return (
    <div className="angosta">
      <Cabecera titulo={c.proveedor} detalle={fechaLarga(c.fecha)} atras={['compras']} />
      <div className="pila">
        <section className="panel">
          <div className="titulo-panel"><h2>{[c.comprobante, c.numero].filter(Boolean).join(' ')}</h2><Estado tipo={c.pagada ? 'pago' : 'rojo'}>{c.pagada ? `Pagada, ${(c.medio || '').toLowerCase()}` : 'A pagar'}</Estado></div>
          <div className="renglones">{(c.items || []).map((it, i) => <div key={i}><span>{it.name}<span className="d">{it.qty} a {plata(it.cost)}</span></span><span>{plata(it.qty * it.cost)}</span></div>)}{c.iva > 0 && <div><span>IVA incluido</span><span>{plata(c.iva)}</span></div>}<div className="total"><span>Total</span><span>{plata(c.total)}</span></div></div>
        </section>
        {conEtiqueta.length > 0 && <button className="btn" onClick={() => setEtiquetas(conEtiqueta.map(it => ({ id: it.id, n: Math.max(1, Math.round(Number(it.qty) || 1)) })))}><QrCode />Imprimir etiquetas</button>}
        <button className="enlace rojo" style={{ justifySelf: 'center' }} onClick={() => setHoja('borrar')}><Trash2 />Borrar compra</button>
      </div>
      {!c.pagada && <div className="siguiente"><button className="btn primario" onClick={() => setHoja('pagar')}>Marcar como pagada</button></div>}
      <HojaEtiquetas pedido={etiquetas} cerrar={() => setEtiquetas(null)} />
      <Hoja abierta={hoja === 'pagar'} cerrar={cerrar} titulo="¿Cómo la pagaste?"><div className="opciones">{lista('medios').map(m => <Boton key={m} className="" alTocar={() => pagarCompra(id, m)} exito="Compra pagada" luego={cerrar}>{m}</Boton>)}</div></Hoja>
      <Confirmar abierta={hoja === 'borrar'} cerrar={cerrar} titulo="¿Borrar esta compra?" texto="Se borra para siempre y los repuestos se descuentan del stock." boton="Borrar compra" accion={() => borrarCompra(id)} exito="Compra borrada" luego={() => reemplazar('compras')} />
    </div>
  );
}

function Nueva() {
  const suppliers = useDato('suppliers'), inventory = useDato('inventory');
  const [f, setF] = useState({ proveedor: '', fecha: hoyISO(), comprobante: 'Factura A', numero: '', medio: medioInicial('Transferencia'), pagada: true });
  const [items, setItems] = useState(leerLlegada); // lo que ya se escaneó en «Llegó mercadería»
  const [total, setTotal] = useState(null); // null: se calcula solo
  const [iva, setIva] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const pon = k => e => setF({ ...f, [k]: e.target.value });
  const suma = totalItems(items.map(i => ({ qty: num(i.qty), cost: num(i.cost) })));
  const totalFinal = total === null ? suma : num(total);
  const conIva = f.comprobante === 'Factura A';
  const ivaFinal = !conIva ? 0 : iva === null ? Math.round(ivaDe(totalFinal)) : num(iva);
  const enviar = async e => {
    e.preventDefault();
    if (!items.length) { avisar('Agregá al menos un repuesto', 'error'); return; }
    if (items.some(i => !i.name?.trim())) { avisar('Hay un repuesto sin nombre', 'error'); return; }
    if (totalFinal <= 0) { avisar('Poné cuánto costó', 'error'); return; }
    setOcupado(true);
    const id = await hacer(() => crearCompra({ ...f, proveedor: f.proveedor.trim(), items: itemsLimpios(items), total: totalFinal, iva: ivaFinal }), 'Compra guardada y stock actualizado');
    if (id) { guardarLlegada([]); reemplazar('compra', id); } else setOcupado(false);
  };
  return (
    <form className="angosta" onSubmit={enviar}>
      <Cabecera titulo="Factura de compra" atras={['compras']} />
      <div className="pila">
        <section className="panel formulario">
          <Campo etiqueta="Proveedor"><input value={f.proveedor} onChange={pon('proveedor')} required pattern=".*\S.*" list="proveedores" autoComplete="off" /></Campo>
          <datalist id="proveedores">{[...new Set([...suppliers.map(s => s.name), ...inventory.map(p => p.supplier)])].filter(Boolean).map(s => <option key={s} value={s} />)}</datalist>
          <div className="par"><Campo etiqueta="Comprobante"><select value={f.comprobante} onChange={pon('comprobante')}>{COMPROBANTES.map(x => <option key={x}>{x}</option>)}</select></Campo><Campo etiqueta="Número"><input value={f.numero} onChange={pon('numero')} /></Campo></div>
          <Campo etiqueta="Fecha"><input type="date" value={f.fecha} onChange={pon('fecha')} required /></Campo>
        </section>
        <section className="panel"><h2>Repuestos</h2><p className="suave chica" style={{ marginBottom: 10 }}>Poné el costo por unidad, con IVA.</p><EditorItems items={items} cambiar={setItems} compra /></section>
        <section className="panel formulario">
          <div className="par"><Campo etiqueta="Total"><Plata valor={total ?? (suma ? String(suma) : '')} cambiar={setTotal} /></Campo>{conIva && <Campo etiqueta="IVA incluido"><Plata valor={iva ?? (ivaFinal ? String(ivaFinal) : '')} cambiar={setIva} /></Campo>}</div>
          <label className="interruptor"><input type="checkbox" checked={f.pagada} onChange={e => setF({ ...f, pagada: e.target.checked })} />Ya la pagué</label>
          {f.pagada && <div className="opciones" role="group" aria-label="Medio de pago">{lista('medios').map(m => <button type="button" key={m} aria-pressed={f.medio === m} onClick={() => setF({ ...f, medio: m })}>{m}</button>)}</div>}
        </section>
        <div className="guardar"><div><span className="suave chica">Total</span><b>{plata(totalFinal)}</b></div><button className="btn primario" disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar compra'}</button></div>
      </div>
    </form>
  );
}
