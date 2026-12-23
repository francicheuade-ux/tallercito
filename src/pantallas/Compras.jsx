import { useState } from 'react';
import { Plus, Truck, Phone, MessageCircle, Trash2 } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { guardarProveedor, borrar } from '../nucleo/acciones';
import { aFecha, fechaCorta, plata, telefonoWhatsApp, mensajeWhatsApp, buscar } from '../nucleo/reglas';
import { Cabecera, Pestanas, Vacio, Estado, Hoja, Campo, Boton, Buscador } from '../ui/piezas';
import { hacer } from '../ui/avisos';
import Tabla from '../ui/Tabla';
import { ir, useCompu } from '../ui/ruta';

export default function Compras() {
  const purchases = useDato('purchases'), suppliers = useDato('suppliers');
  const [vista, setVista] = useState('compras');
  const [q, setQ] = useState('');
  const compu = useCompu();
  const [prov, setProv] = useState(null);
  const orden = (a, b) => aFecha(b.fecha) - aFecha(a.fecha);
  const lista = purchases.filter(c => (vista !== 'pagar' || !c.pagada) && buscar(q, c.proveedor, c.numero, ...(c.items || []).map(i => i.name))).sort(orden);
  const provs = suppliers.filter(s => buscar(q, s.name, s.phone)).sort((a, b) => a.name.localeCompare(b.name, 'es'));
  const debo = purchases.filter(c => !c.pagada).reduce((s, c) => s + (Number(c.total) || 0), 0);
  return (
    <div className="angosta">
      <Cabecera titulo="Compras" detalle={debo > 0 ? `Tenés ${plata(debo)} para pagar` : ''}><button className="btn primario" onClick={() => (vista === 'proveedores' ? setProv({}) : ir('compra', 'nueva'))}><Plus />Nueva</button></Cabecera>
      <Buscador valor={q} cambiar={setQ} placeholder="Proveedor, factura o repuesto" />
      <Pestanas etiqueta="Ver" valor={vista} cambiar={setVista} opciones={[{ id: 'compras', titulo: 'Todas' }, { id: 'pagar', titulo: 'A pagar', cuenta: purchases.filter(c => !c.pagada).length }, { id: 'proveedores', titulo: 'Proveedores' }]} />
      {vista === 'proveedores' ? (!provs.length ? <Vacio icono={Truck} titulo="Sin proveedores">Se agregan solos cuando cargás una compra.</Vacio> : (
        <div className="lista">{provs.map(s => <button className="fila" key={s.id} onClick={() => setProv(s)}><span className="medio"><span className="t">{s.name}</span><span className="d">{s.phone || 'Sin teléfono'}</span></span><span className="fin">{plata(purchases.filter(c => c.proveedor === s.name).reduce((t, c) => t + (Number(c.total) || 0), 0))}<span className="d">comprado</span></span></button>)}</div>
      )) : !lista.length ? <Vacio icono={Truck} titulo={vista === 'pagar' ? 'No debés nada a proveedores' : 'Todavía no cargaste compras'}>{vista === 'compras' && 'Cargá una y los repuestos se suman solos al stock.'}</Vacio> : compu ? (
        <Tabla filas={lista} abrir={c => ['compra', c.id]} columnas={[
          { id: 'f', t: 'Fecha', ver: c => fechaCorta(c.fecha), valor: c => +aFecha(c.fecha) },
          { id: 'p', t: 'Proveedor', ver: c => <><b>{c.proveedor}</b><span className="d recorte">{(c.items || []).map(i => i.name).join(', ')}</span></>, valor: c => c.proveedor },
          { id: 'c', t: 'Comprobante', ver: c => [c.comprobante, c.numero].filter(Boolean).join(' '), extra: true },
          { id: 'e', t: 'Pago', ver: c => <Estado tipo={c.pagada ? 'pago' : 'rojo'}>{c.pagada ? 'Pagada' : 'A pagar'}</Estado>, valor: c => (c.pagada ? 1 : 0) },
          { id: 't', t: 'Total', ver: c => plata(c.total), valor: c => c.total, num: true }]} />
      ) : (
        <div className="lista">{lista.map(c => <button className="fila" key={c.id} onClick={() => ir('compra', c.id)}><span className="medio"><span className="t">{c.proveedor}</span><span className="d">{fechaCorta(c.fecha)}, {(c.items || []).map(i => i.name).join(', ')}</span></span><span className="fin">{plata(c.total)}{!c.pagada && <Estado tipo="rojo">A pagar</Estado>}</span></button>)}</div>
      )}
      <Hoja abierta={!!prov} cerrar={() => setProv(null)} titulo={prov?.id ? 'Proveedor' : 'Nuevo proveedor'}>{prov && <FormProveedor s={prov} cerrar={() => setProv(null)} />}</Hoja>
    </div>
  );
}

function FormProveedor({ s, cerrar }) {
  const [f, setF] = useState({ name: s.name || '', phone: s.phone || '', cuit: s.cuit || '' });
  const pon = k => e => setF({ ...f, [k]: e.target.value });
  return (
    <form className="formulario" onSubmit={async e => { e.preventDefault(); if (await hacer(() => guardarProveedor({ ...(s.id ? { id: s.id } : {}), ...f, name: f.name.trim() }), 'Proveedor guardado')) cerrar(); }}>
      <Campo etiqueta="Nombre"><input value={f.name} onChange={pon('name')} required pattern=".*\S.*" /></Campo>
      <div className="par"><Campo etiqueta="Teléfono"><input type="tel" value={f.phone} onChange={pon('phone')} /></Campo><Campo etiqueta="CUIT"><input inputMode="numeric" value={f.cuit} onChange={pon('cuit')} /></Campo></div>
      {s.id && telefonoWhatsApp(s.phone) && <div className="botones"><a className="btn" href={mensajeWhatsApp(s.phone, 'Hola, necesito pedirte: ')} target="_blank" rel="noreferrer"><MessageCircle />Pedir por WhatsApp</a><a className="btn" href={`tel:${s.phone}`}><Phone />Llamar</a></div>}
      <button className="btn primario">Guardar</button>
      {s.id && <Boton className="enlace rojo" alTocar={() => borrar('suppliers', s.id)} exito="Proveedor borrado" luego={cerrar}><Trash2 />Borrar proveedor</Boton>}
    </form>
  );
}
