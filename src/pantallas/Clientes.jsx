import { useMemo, useState } from 'react';
import { useDatos } from '../datos';
import { Icono, Patente, ir } from '../componentes/base';
import { plata, buscar, esOrganismo, deudaDe } from '../util';

export default function Clientes() {
  const { clients, vehicles, repairs } = useDatos();
  const [q, setQ] = useState('');
  const [filtro, setFiltro] = useState('todos');

  const filas = useMemo(() => clients.map(c => ({
    c, autos: vehicles.filter(v => v.clientId === c.id), deuda: deudaDe(c, repairs),
  })).sort((a, b) => b.deuda - a.deuda || (a.c.name || '').localeCompare(b.c.name || '')), [clients, vehicles, repairs]);

  const lista = filas
    .filter(({ c, deuda }) => filtro === 'todos' || (filtro === 'deuda' && deuda > 0) || (filtro === 'organismos' && esOrganismo(c)))
    .filter(({ c, autos }) => buscar(q, c.name, c.phone, c.email, ...autos.map(v => v.plate), ...autos.map(v => v.interno)));

  return (
    <section aria-label="Clientes">
      <div className="encabezado">
        <div><h1>Clientes</h1><p>{clients.length} clientes, {vehicles.length} vehículos</p></div>
        <button className="btn principal" onClick={() => ir('cliente', 'nuevo')}><Icono n="mas" chico />Nuevo</button>
      </div>
      <label className="buscador">
        <Icono n="lupa" chico />
        <input type="search" placeholder="Nombre, teléfono, patente o interno" aria-label="Buscar cliente" value={q} onChange={e => setQ(e.target.value)} />
      </label>
      <div className="filtros" role="group" aria-label="Filtrar clientes">
        <button className="chip" aria-pressed={filtro === 'todos'} onClick={() => setFiltro('todos')}>Todos</button>
        <button className="chip" aria-pressed={filtro === 'deuda'} onClick={() => setFiltro('deuda')}>Con deuda ({filas.filter(f => f.deuda > 0).length})</button>
        <button className="chip" aria-pressed={filtro === 'organismos'} onClick={() => setFiltro('organismos')}>Municipalidad y organismos</button>
      </div>
      <div className="lista">
        {lista.length ? lista.map(({ c, autos, deuda }) => (
          <button className="renglon" key={c.id} onClick={() => ir('cliente', c.id)}>
            <span className="inicial">{(c.name || '?')[0]}</span>
            <span className="cuerpo">
              <span className="titulo" style={{ display: 'block' }}>{c.name || 'Sin nombre'}</span>
              <span className="detalle">{c.phone || (esOrganismo(c) ? 'Organismo' : 'Sin teléfono')}</span>
              {autos.length > 0 && <span className="patentes-mini">{autos.slice(0, 4).map(v => <Patente key={v.id} p={v.plate} mini />)}{autos.length > 4 && <span className="detalle">y {autos.length - 4} más</span>}</span>}
            </span>
            <span className="lado">{deuda > 0 && <span className="plata debe num">{plata(deuda)}</span>}</span>
          </button>
        )) : <div className="vacio"><p>{q ? 'Nadie coincide con la búsqueda.' : 'Todavía no hay clientes acá.'}</p></div>}
      </div>
    </section>
  );
}
