import { useMemo, useState } from 'react';
import { useDatos } from '../datos';
import { Icono, Patente, ir } from '../componentes/base';
import { plata, buscar, etapaDe, textoEstado, totalDe } from '../util';

const CLASE = { enviado: 'visto', oc: 'aceptado', trabajo: 'enviado', facturado: 'visto', cobrado: 'aceptado' };

const FILTROS = [
  { id: 'abiertos', titulo: 'Todo lo abierto', f: b => etapaDe(b) !== 'cobrado' },
  { id: 'enviado', titulo: 'Esperan orden de compra', f: b => etapaDe(b) === 'enviado' },
  { id: 'oc', titulo: 'Con orden de compra', f: b => etapaDe(b) === 'oc' },
  { id: 'facturado', titulo: 'Facturado sin cobrar', f: b => etapaDe(b) === 'facturado' },
  { id: 'todos', titulo: 'Todos', f: () => true },
];

export default function Presupuestos() {
  const { budgets } = useDatos();
  const [filtro, setFiltro] = useState('abiertos');
  const [q, setQ] = useState('');

  const ordenados = useMemo(() => [...budgets].sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0) || String(b.budgetNumber).localeCompare(String(a.budgetNumber))), [budgets]);
  const elegido = FILTROS.find(x => x.id === filtro);
  const lista = ordenados.filter(elegido.f).filter(b => buscar(q, b.plate, b.clientName, b.vehicle, b.budgetNumber, b.interno, b.oc?.numero));

  return (
    <section aria-label="Presupuestos">
      <div className="encabezado">
        <div><h1>Presupuestos</h1><p>{budgets.filter(b => etapaDe(b) === 'enviado').length} esperando orden de compra</p></div>
        <button className="btn principal" onClick={() => ir('presupuesto', 'nuevo')}><Icono n="mas" chico />Nuevo</button>
      </div>
      <label className="buscador">
        <Icono n="lupa" chico />
        <input type="search" placeholder="Patente, interno, cliente u orden de compra" aria-label="Buscar presupuesto" value={q} onChange={e => setQ(e.target.value)} />
      </label>
      <div className="filtros" role="group" aria-label="Filtrar presupuestos">
        {FILTROS.map(x => {
          const n = x.id === 'todos' || x.id === 'abiertos' ? null : budgets.filter(x.f).length;
          return <button key={x.id} className="chip" aria-pressed={filtro === x.id} onClick={() => setFiltro(x.id)}>{x.titulo}{n ? ` (${n})` : ''}</button>;
        })}
      </div>
      <div className="lista">
        {lista.length ? lista.map(b => (
          <button className="renglon apilado" key={b.id} onClick={() => ir('presupuesto', b.id)}>
            <Patente p={b.plate} />
            <span className="cuerpo">
              <span className="titulo" style={{ display: 'block' }}>{b.clientName || 'Sin cliente'}{b.dependencia ? `, ${b.dependencia}` : ''}</span>
              <span className="detalle">{[b.vehicle, b.interno && `interno ${b.interno}`].filter(Boolean).join(', ')}{b.description ? `. ${b.description}` : ''}</span>
              <span style={{ display: 'block', marginTop: 6 }}><span className={`estado-presu ${CLASE[etapaDe(b)]}`}>{textoEstado(b)}</span></span>
            </span>
            <span className="lado">
              <span className="num" style={{ fontWeight: 700, fontSize: 19 }}>{plata(b.oc?.monto || totalDe(b))}</span>
              <span className="detalle" style={{ display: 'block' }}>N.º {b.budgetNumber || 's/n'}</span>
            </span>
          </button>
        )) : (
          <div className="vacio">
            <p>{q ? 'Nada coincide con la búsqueda.' : `No hay presupuestos en "${elegido.titulo.toLowerCase()}".`}</p>
            {!q && filtro !== 'todos' && <button className="btn tenue" onClick={() => setFiltro('todos')}>Ver todos</button>}
          </div>
        )}
      </div>
    </section>
  );
}
