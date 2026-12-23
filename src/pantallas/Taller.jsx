import { useMemo, useState } from 'react';
import { Plus, Search, Wrench } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { actualizarOrden } from '../nucleo/acciones';
import { ESTADOS, proximoEstado, saldoDe, totalACobrar, plata, diasDesde, etapaDe, faltaFacturar, aFecha, fechaCorta, buscar, numeroOrden, estadoDe, hoyISO } from '../nucleo/reglas';
import { corriendo, paraLlamar } from '../nucleo/proceso';
import { Cabecera, Pestanas, Patente, Vacio, Boton, Buscador, Estado } from '../ui/piezas';
import Tabla from '../ui/Tabla';
import { ir, useHash } from '../ui/ruta';
import { hacer } from '../ui/avisos';

export default function Taller({ nuevo }) {
  const repairs = useDato('repairs');
  const budgets = useDato('budgets');
  const clients = useDato('clients');
  const [vista, setVista] = useState(() => sessionStorage.getItem('taller-vista') || '');
  const [encima, setEncima] = useState('');
  const [modo, setModo] = useState(() => localStorage.getItem('taller-modo') || 'tablero');
  const [q, setQ] = useState('');
  const cambiarModo = m => { localStorage.setItem('taller-modo', m); setModo(m); };

  const porEstado = useMemo(() => {
    const m = Object.fromEntries(ESTADOS.map(e => [e.id, []]));
    repairs.forEach(r => (m[r.status] || m.pendiente).push(r));
    // Lo que hace más que espera va primero; los entregados, al revés.
    Object.entries(m).forEach(([k, l]) => l.sort((a, b) => (aFecha(a.date) - aFecha(b.date)) * (k === 'entregado' ? -1 : 1)));
    return m;
  }, [repairs]);

  const adentro = ESTADOS.slice(0, 3);
  // En el celular arranca en la primera etapa que tenga autos.
  const actual = vista || adentro.find(e => porEstado[e.id].length)?.id || 'pendiente';
  const elegir = v => { sessionStorage.setItem('taller-vista', v); setVista(v); };

  const turnosHoy = useDato('appointments').filter(t => t.fecha === hoyISO() && t.estado === 'agendado');
  const llamar = paraLlamar(useDato('vehicles'));
  const conOC = budgets.filter(b => etapaDe(b) === 'oc');
  const sinFactura = repairs.filter(r => faltaFacturar(r, clients));
  const deudas = repairs.filter(r => r.status === 'entregado' && saldoDe(r) > 0);
  const total = adentro.reduce((s, e) => s + porEstado[e.id].length, 0);

  const pasa = r => buscar(q, r.plate, r.vehicle, r.clientName, r.description, r.interno, r.orderNumber, r.oc?.numero);

  const soltar = (e, estado) => {
    e.preventDefault(); setEncima('');
    const id = e.dataTransfer.getData('text/orden');
    const r = repairs.find(x => x.id === id);
    if (r && r.status !== estado.id) hacer(() => actualizarOrden(id, { status: estado.id }), `${r.vehicle || 'Orden'}: ${estado.paso.toLowerCase()}`);
  };

  return (
    <>
      <Cabecera titulo="Taller" detalle={total === 1 ? '1 auto adentro' : `${total} autos adentro`}>
        <button className="icono-btn solo-celu" onClick={() => window.dispatchEvent(new Event('tallercito:buscar'))} aria-label="Buscar"><Search /></button>
        <button className="btn primario solo-celu" onClick={nuevo}><Plus />Nuevo</button>
      </Cabecera>

      {(turnosHoy.length > 0 || llamar.length > 0 || conOC.length > 0 || sinFactura.length > 0 || deudas.length > 0) && (
        <div className="por-hacer" aria-label="Para hacer">
          {turnosHoy.length > 0 && <button onClick={() => ir('agenda')}><span className="n">{turnosHoy.length}</span>{turnosHoy.length === 1 ? 'turno hoy' : 'turnos hoy'}</button>}
          {conOC.length > 0 && <button onClick={() => ir('oc')}><span className="n">{conOC.length}</span>con orden de compra, para empezar</button>}
          {sinFactura.length > 0 && <button onClick={() => (sinFactura.length === 1 ? ir('orden', sinFactura[0].id) : ir('plata', 'facturar'))}><span className="n ambar">{sinFactura.length}</span>para facturar</button>}
          {deudas.length > 0 && <button onClick={() => ir('plata', 'cobrar')}><span className="n rojo">{deudas.length}</span>{deudas.length === 1 ? 'entregado sin cobrar' : 'entregados sin cobrar'}</button>}
          {llamar.length > 0 && <button onClick={() => ir('agenda', 'llamar')}><span className="n verde">{llamar.length}</span>{llamar.length === 1 ? 'para avisarle del service' : 'para avisarles del service'}</button>}
        </div>
      )}

      <div className="solo-celu">
        <Pestanas etiqueta="Etapa" valor={actual} cambiar={elegir} opciones={ESTADOS.map(e => ({ id: e.id, titulo: e.titulo, cuenta: e.id === 'entregado' ? 0 : porEstado[e.id].length }))} />
        <Tarjetas lista={porEstado[actual].slice(0, 60)} estado={actual} />
      </div>

      <div className="solo-compu">
        <div className="herramientas">
          <Pestanas etiqueta="Cómo verlo" valor={modo} cambiar={cambiarModo} opciones={[{ id: 'tablero', titulo: 'Tablero' }, { id: 'lista', titulo: 'Lista' }]} />
          <Buscador valor={q} cambiar={setQ} placeholder="Filtrar por patente, cliente o trabajo" />
        </div>
        {modo === 'tablero' ? (
          <div className="tablero">
            {ESTADOS.map(e => {
              const lista = porEstado[e.id].filter(pasa);
              return (
                <section key={e.id} className={`columna ${encima === e.id ? 'encima' : ''}`} onDragOver={ev => { ev.preventDefault(); setEncima(e.id); }} onDragLeave={ev => { if (!ev.currentTarget.contains(ev.relatedTarget)) setEncima(''); }} onDrop={ev => soltar(ev, e)}>
                  <h2>{e.titulo}<span className="cuenta">{lista.length}</span></h2>
                  {lista.length ? <div className="tarjetas">{lista.slice(0, e.id === 'entregado' ? 12 : 100).map(r => <Tarjeta key={r.id} r={r} />)}</div> : <p className="hueco">{q ? 'Nada con ese filtro' : VACIOS[e.id]}</p>}
                </section>
              );
            })}
          </div>
        ) : (
          <Tabla filas={repairs.filter(pasa)} abrir={r => ['orden', r.id]} inicial={{ id: 'f', dir: -1 }} columnas={[
            { id: 'o', t: 'Orden', ver: numeroOrden, valor: r => Number(numeroOrden(r)) || 0, extra: true },
            { id: 'f', t: 'Entró', ver: r => fechaCorta(r.date), valor: r => +aFecha(r.date) },
            { id: 'v', t: 'Vehículo', ver: r => <><b>{r.vehicle || 'Vehículo'}</b><span className="d">{r.clientName}</span></>, valor: r => r.vehicle || '' },
            { id: 'p', t: 'Patente', ver: r => <Patente p={r.plate} />, valor: r => r.plate || '' },
            { id: 'd', t: 'Trabajo', ver: r => <span className="recorte">{r.description}</span>, extra: true },
            { id: 'e', t: 'Estado', ver: r => <Estado tipo={r.status}>{estadoDe(r).paso}</Estado>, valor: r => ESTADOS.indexOf(estadoDe(r)) },
            { id: 't', t: 'Total', ver: r => (totalACobrar(r) ? plata(totalACobrar(r)) : ''), valor: totalACobrar, num: true, extra: true },
            { id: 's', t: 'Debe', ver: r => (saldoDe(r) ? <span className="negativo">{plata(saldoDe(r))}</span> : ''), valor: saldoDe, num: true }]} />
        )}
      </div>
    </>
  );
}

const VACIOS = { pendiente: 'No hay autos esperando', en_proceso: 'Ningún auto en curso', listo: 'Nada listo para retirar', entregado: 'Todavía no entregaste autos' };

function Tarjetas({ lista, estado }) {
  if (!lista.length) return <Vacio icono={Wrench} titulo={VACIOS[estado]} />;
  if (estado === 'entregado') return <div className="lista">{lista.map(r => <FilaOrden key={r.id} r={r} />)}</div>;
  return <div className="tarjetas">{lista.map(r => <Tarjeta key={r.id} r={r} />)}</div>;
}

function Tarjeta({ r }) {
  const dias = diasDesde(r.date);
  const total = totalACobrar(r);
  const sig = proximoEstado(r), elegida = useHash() === `#/orden/${r.id}`;
  return (
    <article data-fila aria-selected={elegida} onClick={e => { if (e.target === e.currentTarget) ir('orden', r.id); }} className="tarjeta" draggable onDragStart={e => e.dataTransfer.setData('text/orden', r.id)}>
      <button className="abrir" onClick={() => ir('orden', r.id)}>
        <span className="arriba"><span className="auto">{r.vehicle || 'Vehículo sin datos'}</span><Patente p={r.plate} /></span>
        {r.description && <span className="tarea">{r.description}</span>}
        {(r.mecanico || r.tareas?.length > 0) && <span className={`mano ${corriendo(r) ? 'andando' : ''}`}>{[r.mecanico, r.tareas?.length > 0 && `${r.tareas.filter(t => t.ok).length} de ${r.tareas.length} tareas`].filter(Boolean).join(', ')}</span>}
      </button>
      <div className="pie">
        <div className="quien">
          <span>{r.clientName || 'Sin cliente'}{r.interno ? `, interno ${r.interno}` : ''}</span>
          <span>{dias === 0 ? 'Entró hoy' : dias === 1 ? 'Entró ayer' : `Hace ${dias} días`}{total > 0 && `, ${plata(total)}`}</span>
        </div>
        {sig && <Boton className="btn chico" alTocar={() => actualizarOrden(r.id, { status: sig.id })} exito={`${r.vehicle || 'Orden'}: ${sig.paso.toLowerCase()}`}>{ESTADOS.find(e => e.id === r.status)?.accion || 'Empezar'}</Boton>}
      </div>
    </article>
  );
}

export function FilaOrden({ r }) {
  const saldo = saldoDe(r);
  return (
    <button className="fila" onClick={() => ir('orden', r.id)}>
      <span className="medio"><span className="t">{r.vehicle || 'Vehículo'}</span><span className="d">{[r.description, r.clientName].filter(Boolean).join('. ')}</span></span>
      <span className="fin"><Patente p={r.plate} /><span className={`d ${saldo > 0 ? 'negativo' : ''}`}>{saldo > 0 ? `Debe ${plata(saldo)}` : fechaCorta(r.date)}</span></span>
    </button>
  );
}
