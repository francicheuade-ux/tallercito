import { useState } from 'react';
import { Plus, ClipboardCheck } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { aFecha, buscar, fechaCorta, plata, saldoDe } from '../nucleo/reglas';
import { Cabecera, Buscador, Pestanas, Patente, Vacio, Estado } from '../ui/piezas';
import Tabla from '../ui/Tabla';
import HojaOC from '../ui/HojaOC';
import { ir, useCompu } from '../ui/ruta';

const PASOS = {
  empezar: ['Para empezar', 'oc'], taller: ['En el taller', 'trabajo'], facturar: ['Para facturar', 'ambar'], cobrar: ['Sin cobrar', 'rojo'], cobrada: ['Cobrada', 'cobrado'],
};
const pasoDe = r => (!r ? 'empezar' : r.paymentStatus === 'pagado' ? 'cobrada' : r.factura ? 'cobrar' : ['listo', 'entregado'].includes(r.status) ? 'facturar' : 'taller');

export default function OrdenesCompra() {
  const budgets = useDato('budgets'), repairs = useDato('repairs');
  const compu = useCompu();
  const [q, setQ] = useState('');
  const [vista, setVista] = useState('abiertas');
  const [cargar, setCargar] = useState(false);
  const deOrden = repairs.filter(r => r.oc && !budgets.some(b => b.id === r.budgetId));
  const todas = [
    ...budgets.filter(b => b.oc).map(b => ({ x: b, r: repairs.find(r => r.id === b.repairId), ruta: ['presupuesto', b.id] })),
    ...deOrden.map(r => ({ x: r, r, ruta: ['orden', r.id] })),
  ].map(o => ({ ...o, id: o.x.id, oc: o.x.oc, paso: pasoDe(o.r), saldo: o.r ? saldoDe(o.r) : o.x.oc.monto })).sort((a, b) => aFecha(b.oc.fecha) - aFecha(a.oc.fecha));
  const suma = p => todas.filter(o => p.includes(o.paso)).reduce((s, o) => s + o.saldo, 0);
  const lista = todas.filter(o => (q ? buscar(q, o.oc.numero, o.x.clientName, o.x.vehicle, o.x.plate, o.x.interno, o.r?.factura?.numero) : vista === 'todas' || (vista === 'abiertas' ? o.paso !== 'cobrada' : o.paso === vista)));
  const estado = o => <Estado tipo={PASOS[o.paso][1]}>{PASOS[o.paso][0]}</Estado>;
  const cuenta = p => todas.filter(o => o.paso === p).length;
  return (
    <div className="angosta">
      <Cabecera titulo="Órdenes de compra"><button className="btn primario" onClick={() => setCargar(true)}><Plus />Cargar</button></Cabecera>
      {todas.length > 0 && <div className="cifras"><div><span>Aprobado sin terminar</span><b>{plata(suma(['empezar', 'taller']))}</b></div><div><span>Para facturar</span><b>{plata(suma(['facturar']))}</b></div><div><span>Facturado sin cobrar</span><b>{plata(suma(['cobrar']))}</b></div></div>}
      <Buscador valor={q} cambiar={setQ} placeholder="Número, vehículo, interno o factura" />
      <Pestanas etiqueta="Ver" valor={vista} cambiar={setVista} opciones={[{ id: 'abiertas', titulo: 'Abiertas' }, ...['empezar', 'facturar', 'cobrar'].map(p => ({ id: p, titulo: PASOS[p][0], cuenta: cuenta(p) })), { id: 'todas', titulo: 'Todas' }]} />
      {!lista.length ? <Vacio icono={ClipboardCheck} titulo={q ? 'Ninguna coincide con la búsqueda' : todas.length ? 'Nada en este paso' : 'Todavía no cargaste órdenes de compra'}>{!todas.length && 'Cuando te aprueben un presupuesto, cargala acá y seguila hasta cobrarla.'}</Vacio>
        : compu ? <Tabla filas={lista} abrir={o => o.ruta} columnas={[
          { id: 'n', t: 'Número', ver: o => <b>{o.oc.numero}</b>, valor: o => o.oc.numero },
          { id: 'f', t: 'Fecha', ver: o => fechaCorta(o.oc.fecha), valor: o => +aFecha(o.oc.fecha), extra: true },
          { id: 'v', t: 'Vehículo', ver: o => <>{o.x.vehicle}<span className="d">{o.x.clientName}{o.x.interno && `, interno ${o.x.interno}`}</span></>, valor: o => o.x.vehicle },
          { id: 'p', t: 'Patente', ver: o => <Patente p={o.x.plate} />, extra: true },
          { id: 'fa', t: 'Factura', ver: o => o.r?.factura?.numero || '', valor: o => o.r?.factura?.numero || '', extra: true },
          { id: 'e', t: 'Estado', ver: estado, valor: o => Object.keys(PASOS).indexOf(o.paso) },
          { id: 'm', t: 'Importe', ver: o => plata(o.oc.monto), valor: o => o.oc.monto, num: true }]} />
          : <div className="lista">{lista.map(o => <button className="fila" key={o.id} onClick={() => ir(...o.ruta)}><span className="medio"><span className="t">OC {o.oc.numero}</span><span className="d">{o.x.vehicle}, {o.x.clientName}</span>{estado(o)}</span><span className="fin">{plata(o.oc.monto)}<Patente p={o.x.plate} /></span></button>)}</div>}
      <HojaOC abierta={cargar} cerrar={() => setCargar(false)} />
    </div>
  );
}
