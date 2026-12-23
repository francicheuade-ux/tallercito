import { useState } from 'react';
import { Plus, Users, Building2, Car } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { buscar, descripcionVehiculo, esOrganismo, deudaDe, plata, normalizarPatente, aFecha, fechaCorta } from '../nucleo/reglas';
import { Cabecera, Buscador, Pestanas, Patente, Vacio } from '../ui/piezas';
import HojaVehiculo from '../ui/HojaVehiculo';
import Tabla from '../ui/Tabla';
import { ir, useCompu } from '../ui/ruta';

const cuantos = (n, uno, varios) => (n ? `${n} ${n === 1 ? uno : varios}` : '');

export default function Clientes() {
  const clients = useDato('clients'), vehicles = useDato('vehicles'), repairs = useDato('repairs');
  const [q, setQ] = useState('');
  const compu = useCompu();
  const autosDe = c => vehicles.filter(v => v.clientId === c.id).length;
  const trabajosDe = c => repairs.filter(r => r.clientId === c.id);
  const ultimo = c => Math.max(0, ...trabajosDe(c).map(r => +aFecha(r.date)));
  const [vista, setVista] = useState('clientes');
  const [auto, setAuto] = useState(null);
  const porNombre = (a, b) => (a.name || '').localeCompare(b.name || '', 'es');
  // Buscar una patente también encuentra a su dueño.
  const lista = clients.filter(c => buscar(q, c.name, c.phone, ...vehicles.filter(v => v.clientId === c.id).map(v => v.plate))).sort(porNombre);
  const autos = vehicles.filter(v => buscar(q, v.plate, normalizarPatente(v.plate), descripcionVehiculo(v), v.clientName, v.interno, v.dependencia)).sort((a, b) => descripcionVehiculo(a).localeCompare(descripcionVehiculo(b), 'es'));
  return (
    <div className="angosta">
      <Cabecera titulo="Clientes"><button className="btn primario" onClick={() => (vista === 'clientes' ? ir('cliente', 'nuevo') : setAuto({}))}><Plus />Nuevo</button></Cabecera>
      <Buscador valor={q} cambiar={setQ} placeholder="Nombre, teléfono o patente" />
      <Pestanas etiqueta="Ver" valor={vista} cambiar={setVista} opciones={[{ id: 'clientes', titulo: 'Clientes', cuenta: lista.length }, { id: 'autos', titulo: 'Vehículos', cuenta: autos.length }]} />
      {vista === 'clientes' ? (!lista.length ? <Vacio icono={Users} titulo={q ? 'Nadie coincide con la búsqueda' : 'Todavía no cargaste clientes'} /> : compu ? (
        <Tabla filas={lista} abrir={c => ['cliente', c.id]} columnas={[
          { id: 'n', t: 'Nombre', ver: c => <><b>{c.name}</b>{esOrganismo(c) && <span className="d">Organismo público</span>}</>, valor: c => c.name },
          { id: 't', t: 'Teléfono', ver: c => c.phone, extra: true },
          { id: 'v', t: 'Vehículos', ver: autosDe, valor: autosDe, num: true, extra: true },
          { id: 'r', t: 'Trabajos', ver: c => trabajosDe(c).length, valor: c => trabajosDe(c).length, num: true },
          { id: 'u', t: 'Última visita', ver: c => (ultimo(c) ? fechaCorta(ultimo(c)) : ''), valor: ultimo, num: true, extra: true },
          { id: 'd', t: 'Debe', ver: c => { const d = deudaDe(c, repairs); return d ? <span className="negativo">{plata(d)}</span> : ''; }, valor: c => deudaDe(c, repairs), num: true }]} />
      ) : (
        <div className="lista">{lista.map(c => { const deuda = deudaDe(c, repairs); return (
          <button className="fila" key={c.id} onClick={() => ir('cliente', c.id)}>
            <span className={`ico ${esOrganismo(c) ? 'azul' : ''}`}>{esOrganismo(c) ? <Building2 /> : (c.name || '?').trim().charAt(0).toUpperCase()}</span>
            <span className="medio"><span className="t">{c.name}</span><span className="d">{[c.phone, cuantos(vehicles.filter(v => v.clientId === c.id).length, 'vehículo', 'vehículos')].filter(Boolean).join(', ')}</span></span>
            {deuda > 0 && <span className="fin negativo">{plata(deuda)}<span className="d">debe</span></span>}
          </button>); })}</div>
      )) : (!autos.length ? <Vacio icono={Car} titulo={q ? 'Ningún vehículo coincide' : 'Todavía no cargaste vehículos'} /> : (
        <div className="lista">{autos.map(v => (
          <button className="fila" key={v.id} onClick={() => setAuto(v)}>
            <span className="medio"><span className="t">{descripcionVehiculo(v) || 'Vehículo'}</span><span className="d">{[v.clientName || 'Sin cliente', v.interno && `interno ${v.interno}`].filter(Boolean).join(', ')}</span></span><Patente p={v.plate} />
          </button>))}</div>
      ))}
      <HojaVehiculo v={auto} abierta={!!auto} cerrar={() => setAuto(null)} />
    </div>
  );
}
