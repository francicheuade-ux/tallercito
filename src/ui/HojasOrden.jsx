import { useState } from 'react';
import { Copy } from 'lucide-react';
import { cobrar, facturar, actualizarOrden } from '../nucleo/acciones';
import { lista, medioInicial } from '../nucleo/config';
import { hoyISO, plata, saldoDe, totalACobrar, detalleFactura, num, totalItems, ordenDeOrganismo, itemsLimpios, juntar, esAdmin } from '../nucleo/reglas';
import { useDato } from '../nucleo/almacen';
import { Hoja, Campo, Plata } from './piezas';
import EditorItems from './EditorItems';
import { ElegirArmado } from './Armados';
import { vehiculoDe } from '../nucleo/proceso';
import { hacer, avisar } from './avisos';
import FacturaArca from './FacturaArca';
import { useServidor } from '../nucleo/servidor';
import { armarFactura, condicionDe, leerNumero, tipoPara, CONDICIONES } from '../nucleo/arca';

const texto = n => (n ? String(Math.round(n)) : '');

export function HojaCobro({ r, ...p }) {
  return <Hoja {...p} titulo="Registrar cobro"><FormCobro r={r} cerrar={p.cerrar} /></Hoja>;
}
function FormCobro({ r, cerrar }) {
  const organismo = ordenDeOrganismo(r, useDato('clients'));
  const saldo = saldoDe(r);
  const [f, setF] = useState({ monto: texto(saldo), retenciones: '', medio: medioInicial(organismo ? 'Transferencia' : 'Efectivo'), fecha: hoyISO() });
  const queda = saldo - num(f.monto) - num(f.retenciones);
  const enviar = async e => {
    e.preventDefault();
    if (num(f.monto) + num(f.retenciones) <= 0) { avisar('Poné cuánto cobraste', 'error'); return; }
    if (await hacer(() => cobrar(r.id, f), 'Cobro registrado')) cerrar();
  };
  return (
    <form className="formulario" onSubmit={enviar}>
      <Campo etiqueta="Cuánto entró"><Plata valor={f.monto} cambiar={monto => setF({ ...f, monto })} autoFocus /></Campo>
      {organismo && <Campo etiqueta="Retenciones" ayuda="Lo que te descontaron: cuenta como cobrado, pero no entra a la caja."><Plata valor={f.retenciones} cambiar={v => setF({ ...f, retenciones: v, monto: num(f.monto) + num(f.retenciones) === saldo ? texto(saldo - num(v)) : f.monto })} /></Campo>}
      <div className="opciones" role="group" aria-label="Medio de pago">{lista('medios').map(m => <button type="button" key={m} aria-pressed={f.medio === m} onClick={() => setF({ ...f, medio: m })}>{m}</button>)}</div>
      <Campo etiqueta="Fecha"><input type="date" value={f.fecha} max={hoyISO()} required onChange={e => setF({ ...f, fecha: e.target.value })} /></Campo>
      <button className="btn primario">Guardar cobro</button>
      <p className="suave chica" style={{ textAlign: 'center' }}>{queda > 0 ? `Van a quedar debiendo ${plata(queda)}` : 'Queda todo pago'}</p>
    </form>
  );
}

export function HojaFactura({ r, ...p }) {
  const { factura: modo } = useServidor(), admin = esAdmin(useDato('sesion'));
  return <Hoja {...p} titulo="Factura">{p.abierta && <ElegirFactura r={r} modo={admin && modo} cerrar={p.cerrar} />}</Hoja>;
}
// Se decide al abrir: cuando la factura sale, la ventana sigue mostrando el resultado.
function ElegirFactura({ r, modo, cerrar }) {
  const [directa, setDirecta] = useState(!!modo && !r.factura);
  return directa ? <FacturaArca r={r} modo={modo} cerrar={cerrar} aMano={() => setDirecta(false)} /> : <FormFactura r={r} cerrar={cerrar} />;
}
function FormFactura({ r, cerrar }) {
  const clients = useDato('clients'), repairs = useDato('repairs');
  const cliente = clients.find(c => c.id === r.clientId);
  const condicion = condicionDe(cliente, ordenDeOrganismo(r, clients));
  const [f, setF] = useState(r.factura ? { ...r.factura, monto: texto(r.factura.monto) } : { tipo: tipoPara(condicion), numero: '', fecha: hoyISO(), monto: texto(totalACobrar(r)), detalle: detalleFactura(r) });
  const [err, setErr] = useState('');
  const lista = armarFactura(f, cliente, condicion);
  const enviar = async e => {
    e.preventDefault();
    if (!leerNumero(f.numero)) { setErr('Va con punto de venta y número: 1-123'); return; }
    if (repairs.some(x => x.id !== r.id && x.factura?.tipo === f.tipo && x.factura.numero === lista.numero)) { setErr('Ese número ya está en otra orden'); return; }
    if (lista.monto <= 0) { avisar('Poné el importe de la factura', 'error'); return; }
    if (await hacer(() => facturar(r.id, lista), 'Factura cargada')) cerrar();
  };
  return (
    <form className="formulario" onSubmit={enviar} noValidate>
      <p className="suave chica">Emitila en ARCA con este detalle y anotá acá el número. {r.clientName}: {CONDICIONES.find(c => c.id === condicion).titulo.toLowerCase()}{cliente?.cuit ? `, ${cliente.cuit}` : ', sin CUIT cargado'}.</p>
      <Campo etiqueta="Detalle"><textarea value={f.detalle} onChange={e => setF({ ...f, detalle: e.target.value })} /></Campo>
      <button type="button" className="btn gris" onClick={() => navigator.clipboard.writeText(f.detalle).then(() => avisar('Detalle copiado'), () => avisar('No se pudo copiar', 'error'))}><Copy />Copiar detalle</button>
      <div className="par">
        <Campo etiqueta="Tipo"><select value={f.tipo} onChange={e => setF({ ...f, tipo: e.target.value })}><option>Factura B</option><option>Factura A</option></select></Campo>
        <Campo etiqueta="Número" error={err}><input value={f.numero} placeholder="0001-00000123" onChange={e => { setErr(''); setF({ ...f, numero: e.target.value }); }} /></Campo>
        <Campo etiqueta="Importe" ayuda={`Neto ${plata(lista.neto)}, IVA ${plata(lista.iva)}`}><Plata valor={f.monto} cambiar={monto => setF({ ...f, monto })} /></Campo>
        <Campo etiqueta="Fecha"><input type="date" value={f.fecha} onChange={e => e.target.value && setF({ ...f, fecha: e.target.value })} /></Campo>
      </div>
      <button className="btn primario">Guardar factura</button>
    </form>
  );
}

export function HojaItems({ r, ...p }) {
  return <Hoja {...p} titulo="Repuestos y mano de obra" ancha><FormItems r={r} cerrar={p.cerrar} /></Hoja>;
}
function FormItems({ r, cerrar }) {
  const [items, setItems] = useState(r.partsUsed || []);
  const [mano, setMano] = useState(texto(r.laborCost));
  const [nuevos, setNuevos] = useState([]);
  const vehiculo = vehiculoDe(r, useDato('vehicles')), antes = r.trabajos || [], tareas = r.tareas || [];
  const sumadas = [...new Set(nuevos.flatMap(a => a.tareas || []))].filter(t => !tareas.some(x => x.t === t)).map(t => ({ t, ok: false }));
  const extra = nuevos.length ? { trabajos: [...antes, ...nuevos.map(a => a.id)], tareas: [...tareas, ...sumadas], description: nuevos.reduce((d, a) => (d.includes(a.description) ? d : [d.trim(), a.description].filter(Boolean).join('\n')), r.description || '') } : {};
  const total = totalItems(items.map(i => ({ qty: num(i.qty), cost: num(i.cost) }))) + num(mano);
  return (
    <form className="formulario" onSubmit={async e => { e.preventDefault(); if (await hacer(() => actualizarOrden(r.id, { partsUsed: itemsLimpios(items), laborCost: num(mano), ...extra }), 'Precio actualizado')) cerrar(); }}>
      <ElegirArmado vehiculo={vehiculo} puestos={[...antes, ...nuevos.map(a => a.id)]} alElegir={a => { setNuevos(l => [...l, a]); setItems(l => juntar(l, a.items)); setMano(m => texto(num(m) + a.laborCost)); }} />
      <EditorItems items={items} cambiar={setItems} />
      <Campo etiqueta="Mano de obra"><Plata valor={mano} cambiar={setMano} /></Campo>
      <button className="btn primario">Guardar, total {plata(total)}</button>
    </form>
  );
}
