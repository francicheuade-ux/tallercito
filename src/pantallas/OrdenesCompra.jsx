import { useState } from 'react';
import { Plus, ClipboardCheck } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { aFecha, buscar, fechaCorta, plata } from '../nucleo/reglas';
import { PASOS, paraReclamar, porDependencia, trabajosOrganismo } from '../nucleo/seguimiento';
import { Cabecera, Buscador, Pestanas, Patente, Vacio, Estado } from '../ui/piezas';
import Tabla from '../ui/Tabla';
import HojaOC from '../ui/HojaOC';
import { FilaAviso } from '../ui/Reclamos';
import { ir, useCompu } from '../ui/ruta';

export default function Municipalidad() {
  const budgets = useDato('budgets'), repairs = useDato('repairs'), clients = useDato('clients');
  const compu = useCompu();
  const [q, setQ] = useState('');
  const [vista, setVista] = useState('abiertas');
  const [cargar, setCargar] = useState(false);
  const todas = trabajosOrganismo({ budgets, repairs, clients });
  const avisos = paraReclamar(todas);
  const suma = p => todas.filter(o => p.includes(o.paso)).reduce((s, o) => s + o.monto, 0);
  const lista = todas.filter(o => (q ? buscar(q, o.oc?.numero, o.x.clientName, o.x.vehicle, o.x.plate, o.x.interno, o.x.dependencia, o.b?.budgetNumber, o.r?.factura?.numero) : vista === 'todas' || (vista === 'abiertas' ? o.paso !== 'cobrada' : o.paso === vista)));
  const estado = o => <Estado tipo={PASOS[o.paso].tipo}>{PASOS[o.paso].titulo}</Estado>;
  const cuenta = p => todas.filter(o => o.paso === p).length;
  const titulo = o => (o.oc?.numero ? `OC ${o.oc.numero}` : o.b?.budgetNumber ? `Presupuesto ${Number(o.b.budgetNumber)}` : 'Sin orden de compra');
  return (
    <div className="angosta">
      <Cabecera titulo="Municipalidad"><button className="btn primario" onClick={() => setCargar(true)}><Plus />Orden<span className="solo-compu"> de compra</span></button></Cabecera>
      {!todas.length ? <Vacio icono={ClipboardCheck} titulo="Todavía no hay trabajos para la municipalidad"><p>Hacé un presupuesto para un organismo y seguilo acá hasta cobrarlo.</p><button className="btn primario" onClick={() => ir('presupuesto', 'nuevo')}>Hacer un presupuesto</button></Vacio> : (
        <>
          <div className="cifras cuatro"><div><span>Esperando orden</span><b>{plata(suma(['esperando']))}</b></div><div><span>Aprobado sin terminar</span><b>{plata(suma(['empezar', 'taller']))}</b></div><div><span>Para facturar</span><b>{plata(suma(['facturar']))}</b></div><div><span>Facturado sin cobrar</span><b>{plata(suma(['cobrar']))}</b></div></div>
          {avisos.length > 0 && !q && <section className="panel" style={{ marginBottom: 14 }}><h2>Para mover</h2><div className="lista">{avisos.map(o => <FilaAviso key={o.id} o={o} />)}</div></section>}
          <Buscador valor={q} cambiar={setQ} placeholder="Orden, vehículo, interno, dependencia o factura" />
          {!q && <Pestanas etiqueta="Ver" valor={vista} cambiar={setVista} opciones={[{ id: 'abiertas', titulo: 'Abiertas' }, ...['esperando', 'empezar', 'facturar', 'cobrar'].map(p => ({ id: p, titulo: PASOS[p].titulo, cuenta: cuenta(p) })), { id: 'todas', titulo: 'Todas' }, { id: 'areas', titulo: 'Por dependencia' }]} />}
          {vista === 'areas' && !q ? <Areas lista={porDependencia(todas)} compu={compu} />
            : !lista.length ? <Vacio icono={ClipboardCheck} titulo={q ? 'Ninguno coincide con la búsqueda' : 'Nada en este paso'} />
              : compu ? <Tabla filas={lista} abrir={o => o.ruta} columnas={[
                { id: 'n', t: 'Papel', ver: o => <b>{titulo(o)}</b>, valor: titulo },
                { id: 'v', t: 'Vehículo', ver: o => <>{o.x.vehicle}<span className="d">{[o.x.dependencia || o.x.clientName, o.x.interno && `interno ${o.x.interno}`].filter(Boolean).join(', ')}</span></>, valor: o => o.x.vehicle || '' },
                { id: 'p', t: 'Patente', ver: o => <Patente p={o.x.plate} />, extra: true },
                { id: 'fa', t: 'Factura', ver: o => o.r?.factura?.numero || '', valor: o => o.r?.factura?.numero || '', extra: true },
                { id: 'e', t: 'Estado', ver: estado, valor: o => Object.keys(PASOS).indexOf(o.paso) },
                { id: 'd', t: 'Desde', ver: o => fechaCorta(o.desde), valor: o => +aFecha(o.desde), extra: true },
                { id: 'm', t: 'Importe', ver: o => plata(o.monto), valor: o => o.monto, num: true }]} />
                : <div className="lista">{lista.map(o => <button className="fila" key={o.id} onClick={() => ir(...o.ruta)}><span className="medio"><span className="t">{titulo(o)}</span><span className="d">{[o.x.vehicle, o.x.dependencia || o.x.clientName].filter(Boolean).join(', ')}</span>{estado(o)}</span><span className="fin">{plata(o.monto)}<Patente p={o.x.plate} /></span></button>)}</div>}
        </>
      )}
      <HojaOC abierta={cargar} cerrar={() => setCargar(false)} />
    </div>
  );
}

const tarda = f => (f.demora === null ? 'Sin datos' : f.demora === 1 ? '1 día' : `${f.demora} días`);
function Areas({ lista, compu }) {
  const varios = new Set(lista.map(f => f.cliente)).size > 1;
  if (compu) return (
    <div className="tabla quieta"><table><thead><tr><th>Dependencia</th><th className="num">Esperando orden</th><th className="num">Aprobado</th><th className="num">Para facturar</th><th className="num">Te debe</th><th className="num">Tarda en pagar</th></tr></thead>
      <tbody>{lista.map(f => <tr key={f.id}><td><b>{f.area}</b>{varios && <span className="d">{f.cliente}</span>}</td>{['esperando', 'aprobado', 'facturar'].map(k => <td key={k} className="num">{f[k] ? plata(f[k]) : ''}</td>)}<td className="num">{f.cobrar ? <span className="negativo">{plata(f.cobrar)}</span> : ''}</td><td className="num">{tarda(f)}</td></tr>)}</tbody></table></div>
  );
  return <div className="lista">{lista.map(f => <div className="fila" key={f.id}><span className="medio"><span className="t">{f.area}</span><span className="d">{varios && `${f.cliente}. `}{f.demora === null ? 'Todavía no hay pagos para calcular la demora' : `Tarda ${tarda(f)} en pagar`}</span></span><span className="fin">{plata(f.cobrar)}<span className="d">sin cobrar</span></span></div>)}</div>;
}
