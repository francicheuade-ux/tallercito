import { useState } from 'react';
import { useDato } from '../nucleo/almacen';
import { guardarOC, quitarOC } from '../nucleo/acciones';
import { buscar, etapaDe, hoyISO, num, plata, totalDe } from '../nucleo/reglas';
import { Hoja, Campo, Plata, Boton, Patente, Vacio, Buscador } from './piezas';
import { hacer, avisar } from './avisos';
import { ir } from './ruta';

// Con presupuesto: carga su orden de compra. Sin presupuesto: primero se elige cuál aprobaron.
export default function HojaOC({ b, abierta, cerrar }) {
  const [elegido, setElegido] = useState(null);
  const p = b || elegido;
  const salir = () => { setElegido(null); cerrar(); };
  return <Hoja abierta={abierta} cerrar={salir} titulo={p ? 'Orden de compra' : '¿Qué presupuesto aprobaron?'}>{p ? <Form key={p.id} b={p} cerrar={salir} abrir={!b} /> : <Elegir elegir={setElegido} />}</Hoja>;
}

function Elegir({ elegir }) {
  const [q, setQ] = useState('');
  const todos = useDato('budgets').filter(b => etapaDe(b) === 'enviado');
  const lista = todos.filter(b => buscar(q, b.plate, b.vehicle, b.clientName, b.budgetNumber, b.interno));
  if (!todos.length) return <Vacio titulo="No hay presupuestos esperando respuesta"><button className="btn primario" onClick={() => ir('presupuesto', 'nuevo')}>Hacer un presupuesto</button></Vacio>;
  return <><Buscador valor={q} cambiar={setQ} placeholder="Patente, cliente o número" /><div className="lista">{lista.map(b => <button className="fila" key={b.id} onClick={() => elegir(b)}><span className="medio"><span className="t">{b.vehicle}</span><span className="d">{b.clientName}</span></span><span className="fin">{plata(totalDe(b))}<Patente p={b.plate} /></span></button>)}</div></>;
}

function Form({ b, cerrar, abrir }) {
  const total = totalDe(b);
  const budgets = useDato('budgets');
  const [f, setF] = useState({ numero: b.oc?.numero || '', fecha: b.oc?.fecha || hoyISO(), monto: String(Math.round(b.oc?.monto || total) || '') });
  const enviar = async e => {
    e.preventDefault();
    const numero = f.numero.trim();
    if (num(f.monto) <= 0) { avisar('Poné el importe de la orden de compra', 'error'); return; }
    if (budgets.some(x => x.id !== b.id && x.oc?.numero === numero && x.clientId === b.clientId)) { avisar('Esa orden de compra ya está cargada en otro presupuesto', 'error'); return; }
    if (await hacer(() => guardarOC(b.id, { numero, fecha: f.fecha, monto: num(f.monto) }), 'Orden de compra guardada')) { cerrar(); if (abrir) ir('presupuesto', b.id); }
  };
  return (
    <form className="formulario" onSubmit={enviar}>
      <div className="elegido"><span className="medio"><b>{b.vehicle}</b><br /><span className="suave chica">Presupuestado: {plata(total)}</span></span><Patente p={b.plate} /></div>
      <Campo etiqueta="Número"><input value={f.numero} required pattern=".*\S.*" autoFocus onChange={e => setF({ ...f, numero: e.target.value })} /></Campo>
      <div className="par">
        <Campo etiqueta="Importe"><Plata valor={f.monto} cambiar={monto => setF({ ...f, monto })} required /></Campo>
        <Campo etiqueta="Fecha"><input type="date" value={f.fecha} required onChange={e => setF({ ...f, fecha: e.target.value })} /></Campo>
      </div>
      <button className="btn primario">Guardar orden de compra</button>
      {b.oc && !b.repairId && <Boton className="enlace rojo" alTocar={() => quitarOC(b.id)} exito="Orden de compra quitada" luego={cerrar}>Quitar orden de compra</Boton>}
    </form>
  );
}
