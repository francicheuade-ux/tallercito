import { useState } from 'react';
import { FileText, Plus } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { ultimaDe } from '../nucleo/aprobacion';
import { etapaDe, ETAPAS, buscar, plata, totalDe, fechaCorta, aFecha } from '../nucleo/reglas';
import { Cabecera, Buscador, Pestanas, Patente, Vacio, Estado } from '../ui/piezas';
import Tabla from '../ui/Tabla';
import { ir, useCompu } from '../ui/ruta';

export default function Presupuestos() {
  const budgets = useDato('budgets');
  const aprobaciones = useDato('aprobaciones');
  // Mientras no entró al taller, manda lo que contestó el cliente.
  const etapa = b => { const x = etapaDe(b) === 'enviado' && ultimaDe(b, aprobaciones)?.respuesta; return x === 'si' ? <Estado tipo="pago">Lo aprobó</Estado> : x === 'no' ? <Estado tipo="">Por ahora no</Estado> : <Estado tipo={etapaDe(b)}>{ETAPAS.find(e => e.id === etapaDe(b)).titulo}</Estado>; };
  const [q, setQ] = useState('');
  const compu = useCompu();
  const [vista, setVista] = useState('enviado');
  const grupo = b => ({ enviado: 'enviado', oc: 'oc' }[etapaDe(b)] || 'hechos');
  const cuenta = g => budgets.filter(b => grupo(b) === g).length;
  const lista = budgets.filter(b => (q ? buscar(q, b.plate, b.clientName, b.vehicle, b.budgetNumber, b.oc?.numero, b.interno) : vista === 'todos' || grupo(b) === vista))
    .sort((a, b) => aFecha(b.createdAt || b.date) - aFecha(a.createdAt || a.date));
  return (
    <div className="angosta">
      <Cabecera titulo="Presupuestos"><button className="btn primario" onClick={() => ir('presupuesto', 'nuevo')}><Plus />Nuevo</button></Cabecera>
      <Buscador valor={q} cambiar={setQ} placeholder="Patente, cliente u orden de compra" />
      {!q && <Pestanas etiqueta="Etapa" valor={vista} cambiar={setVista} opciones={[{ id: 'enviado', titulo: 'Esperando', cuenta: cuenta('enviado') }, { id: 'oc', titulo: 'Con orden de compra', cuenta: cuenta('oc') }, { id: 'hechos', titulo: 'Aprobados' }, { id: 'todos', titulo: 'Todos' }]} />}
      {!lista.length ? <Vacio icono={FileText} titulo={q ? 'Nada coincide con la búsqueda' : vista === 'enviado' ? 'No hay presupuestos esperando respuesta' : vista === 'oc' ? 'No hay órdenes de compra para empezar' : vista === 'todos' ? 'Todavía no hiciste presupuestos' : 'Todavía no se aprobó ninguno'} /> : compu ? (
        <Tabla filas={lista} abrir={b => ['presupuesto', b.id]} columnas={[
          { id: 'n', t: 'N.º', ver: b => Number(b.budgetNumber) || '', valor: b => Number(b.budgetNumber) || 0, extra: true },
          { id: 'f', t: 'Fecha', ver: b => fechaCorta(b.createdAt || b.date), valor: b => +aFecha(b.createdAt || b.date) },
          { id: 'v', t: 'Vehículo', ver: b => <>{b.vehicle || 'Vehículo'}<span className="d">{b.clientName}{b.interno && `, interno ${b.interno}`}</span></>, valor: b => b.vehicle || '' },
          { id: 'd', t: 'Trabajo', ver: b => <span className="recorte">{b.description}</span>, extra: true },
          { id: 'p', t: 'Patente', ver: b => <Patente p={b.plate} />, extra: true },
          { id: 'e', t: 'Etapa', ver: etapa, valor: b => ETAPAS.findIndex(e => e.id === etapaDe(b)) },
          { id: 't', t: 'Total', ver: b => plata(b.oc?.monto || totalDe(b)), valor: b => b.oc?.monto || totalDe(b), num: true }]} />
      ) : (
        <div className="lista">
          {lista.map(b => (
            <button className="fila" key={b.id} onClick={() => ir('presupuesto', b.id)}>
              <span className="medio"><span className="t">{b.vehicle || 'Vehículo'}</span><span className="d">{b.clientName}{b.interno && `, interno ${b.interno}`}. {b.oc?.numero ? `OC ${b.oc.numero}` : `Enviado el ${fechaCorta(b.createdAt || b.date)}`}</span>
                {(q || vista === 'hechos' || ultimaDe(b, aprobaciones)?.respuesta) && etapa(b)}</span>
              <span className="fin">{plata(b.oc?.monto || totalDe(b))}<Patente p={b.plate} /></span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
