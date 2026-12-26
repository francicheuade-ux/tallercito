import { MessageCircle, Plus, Search, Sun } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { actualizarOrden, faltaResuelta, pasarATaller, respuestaVista } from '../nucleo/acciones';
import { aFecha, bajo, descripcionVehiculo, diasDesde, estadoDe, faltaFacturar, fechaCorta, fechaLarga, hace, hoyISO, mensajeWhatsApp, ordenDeOrganismo, plata, saldoDe, telefonoWhatsApp, totalACobrar } from '../nucleo/reglas';
import { respuestas } from '../nucleo/aprobacion';
import { corriendo, mensajeListo, queSeHizo } from '../nucleo/proceso';
import { mensajeServices, paraLlamar, porCliente } from '../nucleo/service';
import { paraReclamar, trabajosOrganismo } from '../nucleo/seguimiento';
import { Boton, Cabecera, Patente, Vacio } from '../ui/piezas';
import { FilaAviso } from '../ui/Reclamos';
import { ir } from '../ui/ruta';

const TOPE = 5;

export default function Hoy({ nuevo }) {
  const repairs = useDato('repairs'), budgets = useDato('budgets'), clients = useDato('clients');
  const turnos = useDato('appointments').filter(t => t.fecha === hoyISO() && t.estado === 'agendado').sort((a, b) => (a.hora || '99').localeCompare(b.hora || '99'));
  const vehicles = useDato('vehicles'), taller = useDato('config').tallerConfig;
  const llamar = porCliente(paraLlamar({ vehicles, repairs, taller }));
  const reponer = useDato('inventory').filter(bajo);
  const pedidos = repairs.filter(r => r.status !== 'entregado').flatMap(r => (r.faltan || []).map((x, i) => ({ r, x, i })).filter(p => !p.x.ok));
  // Se puede guardar sin precio. Esto lo recuerda un mes, sin obligar.
  const sinPrecio = repairs.filter(r => ['listo', 'entregado'].includes(estadoDe(r).id) && !r.historico && !r.sinPrecio && !totalACobrar(r) && diasDesde(r.entregadoEn || r.listoEn || r.date) <= 30);
  const viejoPrimero = (a, b) => aFecha(a.date) - aFecha(b.date);
  const de = s => repairs.filter(r => estadoDe(r).id === s).sort(viejoPrimero);
  const siguen = [...de('en_proceso'), ...de('pendiente')], listos = de('listo');
  const avisos = paraReclamar(trabajosOrganismo({ budgets, repairs, clients }));
  // Lo de la municipalidad ya sale en sus avisos: acá van los particulares.
  const deudas = repairs.filter(r => r.status === 'entregado' && saldoDe(r) > 0 && !ordenDeOrganismo(r, clients)).sort(viejoPrimero);
  const contestaron = respuestas(budgets, useDato('aprobaciones'));
  const tel = r => clients.find(c => c.id === r.clientId)?.phone || r.clientPhone;
  const autos = contestaron.length + turnos.length + siguen.length + listos.length, tramites = pedidos.length + sinPrecio.length + avisos.length + deudas.length + reponer.length + llamar.length;

  return (
    <>
      <Cabecera titulo="Hoy" detalle={fechaLarga(hoyISO())}>
        <button className="icono-btn solo-celu" onClick={() => window.dispatchEvent(new Event('tallercito:buscar'))} aria-label="Buscar"><Search /></button>
        <button className="btn primario solo-celu" onClick={nuevo}><Plus />Nuevo</button>
      </Cabecera>
      {!autos && !tramites ? <Vacio icono={Sun} titulo="No hay nada pendiente"><p>Cuando entre un auto o haya algo para cobrar, aparece acá.</p><button className="btn primario" onClick={() => ir('orden', 'nueva')}>Entra un auto</button></Vacio> : (
        <div className="hoy">
          <div className="pila">
            <Bloque titulo="Te contestaron" n={contestaron.length} ver={() => ir('presupuestos')}>
              {contestaron.slice(0, TOPE).map(({ b, a }) => (
                <div className="fila con-accion" key={a.id}>
                  <button className="medio" onClick={() => ir('presupuesto', b.id)}><span className="t">{b.vehicle || 'Vehículo'} <Patente p={b.plate} /></span><span className="d recorte-2">{a.respuesta === 'si' ? `${a.nombre} aprobó ${plata(a.total)} ${hace(a.fecha)}` : `${b.clientName || 'El cliente'}: por ahora no${a.mensaje ? `. «${a.mensaje}»` : ''}`}</span></button>
                  {a.respuesta === 'si' ? <Boton className="btn chico" alTocar={() => pasarATaller(b)} exito="Orden abierta" luego={o => ir('orden', o)}>Pasar al taller</Boton> : <Boton className="btn chico" alTocar={() => respuestaVista(a.id)}>Visto</Boton>}
                </div>))}
            </Bloque>
            <Bloque titulo="Turnos" n={turnos.length} ver={() => ir('agenda')}>
              {turnos.slice(0, TOPE).map(t => <button className="fila" key={t.id} onClick={() => ir('agenda')}><span className="hora">{t.hora || '—'}</span><span className="medio"><span className="t">{t.vehicle || 'Auto'}</span><span className="d">{[t.motivo, t.clientName].filter(Boolean).join('. ')}</span></span>{t.plate && <span className="fin"><Patente p={t.plate} /></span>}</button>)}
            </Bloque>
            <Bloque titulo="En qué seguir" n={siguen.length} ver={() => ir('taller')} vacio="No hay autos para trabajar">
              {siguen.slice(0, TOPE).map(r => (
                <Fila key={r.id} r={r} detalle={[r.description, corriendo(r) ? `Lo está haciendo ${corriendo(r).quien}` : r.mecanico].filter(Boolean).join('. ')}>
                  {r.status === 'en_proceso' ? <Boton className="btn chico" alTocar={() => actualizarOrden(r.id, { status: 'listo' })} exito={`${r.vehicle || 'Orden'}: listo`}>{estadoDe(r).accion}</Boton>
                    : <Boton className="btn chico" alTocar={() => actualizarOrden(r.id, { status: 'en_proceso' })} exito={`${r.vehicle || 'Orden'}: en curso`}>{estadoDe(r).accion}</Boton>}
                </Fila>))}
            </Bloque>
            <Bloque titulo="Listos sin retirar" n={listos.length} ver={() => ir('taller')}>
              {listos.slice(0, TOPE).map(r => (
                <Fila key={r.id} r={r} detalle={[r.clientName, r.listoEn ? `listo ${hace(r.listoEn)}` : `entró ${hace(r.date)}`, saldoDe(r) > 0 && `debe ${plata(saldoDe(r))}`].filter(Boolean).join(', ')}>
                  {telefonoWhatsApp(tel(r)) && <a className="btn chico" href={mensajeWhatsApp(tel(r), mensajeListo(r))} target="_blank" rel="noreferrer"><MessageCircle />Avisar</a>}
                </Fila>))}
            </Bloque>
          </div>
          <div className="pila">
            <Bloque titulo="Repuestos que pidieron" n={pedidos.length} ver={() => ir('taller')}>
              {pedidos.slice(0, TOPE).map(({ r, x, i }) => <Fila key={`${r.id}-${i}`} r={r} titulo={x.t} detalle={`${x.quien} lo pidió ${hace(x.fecha)}`}><Boton className="btn chico" alTocar={() => faltaResuelta(r.id, i)} exito="Marcado: ya está">Ya está</Boton></Fila>)}
            </Bloque>
            <Bloque titulo="Quedaron sin precio" n={sinPrecio.length} ver={() => ir('taller')}>
              {sinPrecio.slice(0, TOPE).map(r => <Fila key={r.id} r={r} detalle={queSeHizo(r).titulo}><Boton className="btn chico" alTocar={() => actualizarOrden(r.id, { sinPrecio: true })} exito="Queda sin precio">No lleva precio</Boton></Fila>)}
            </Bloque>
            <Bloque titulo="Municipalidad" n={avisos.length} ver={() => ir('oc')}>{avisos.slice(0, TOPE).map(o => <FilaAviso key={o.id} o={o} />)}</Bloque>
            <Bloque titulo="Para cobrar" n={deudas.length} ver={() => ir('plata', 'cobrar')}>
              {deudas.slice(0, TOPE).map(r => <button className="fila" key={r.id} onClick={() => ir('orden', r.id)}><span className="medio"><span className="t">{r.clientName || 'Sin cliente'}</span><span className="d">{r.vehicle}, {r.entregadoEn ? `entregado ${hace(r.entregadoEn)}` : `entró hace ${diasDesde(r.date)} días`}</span></span><span className="fin negativo">{plata(saldoDe(r))}</span></button>)}
            </Bloque>
            <Facturar lista={repairs.filter(r => faltaFacturar(r, clients) && !avisos.some(o => o.r?.id === r.id))} />
            <Bloque titulo="Para reponer" n={reponer.length} ver={() => ir('stock')}>
              {reponer.slice(0, TOPE).map(p => <button className="fila" key={p.id} onClick={() => ir('producto', p.id)}><span className="medio"><span className="t">{p.name}</span>{p.supplier && <span className="d">{p.supplier}</span>}</span><span className="fin">{Number(p.quantity) > 0 ? `Quedan ${p.quantity}` : 'No queda'}</span></button>)}
            </Bloque>
            <Bloque titulo="Les toca service" n={llamar.length} ver={() => ir('agenda', 'llamar')}>
              {llamar.slice(0, TOPE).map(autos => { const [v] = autos, t = clients.find(c => c.id === v.clientId)?.phone; return (
                <div className="fila" key={v.id}><span className="medio"><span className="t">{autos.length > 1 ? `${v.clientName || 'Cliente'}: ${autos.length} autos` : descripcionVehiculo(v)}</span><span className="d recorte-2">{autos.length > 1 ? autos.map(descripcionVehiculo).join(', ') : [v.clientName, v.proximo.motivo || `${v.proximo.que}, ${fechaCorta(v.proximo.fecha)}`].filter(Boolean).join(', ')}</span></span>
                  {telefonoWhatsApp(t) && <a className="btn chico" href={mensajeWhatsApp(t, mensajeServices(autos))} target="_blank" rel="noreferrer"><MessageCircle />Avisar</a>}</div>); })}
            </Bloque>
          </div>
        </div>
      )}
    </>
  );
}

function Facturar({ lista }) {
  return <Bloque titulo="Para facturar" n={lista.length} ver={() => ir('plata', 'facturar')}>{lista.slice(0, TOPE).map(r => <button className="fila" key={r.id} onClick={() => ir('orden', r.id)}><span className="medio"><span className="t">{r.vehicle}</span><span className="d">{r.clientName}</span></span><span className="fin">{plata(totalACobrar(r))}</span></button>)}</Bloque>;
}

// Un bloque sin nada no ocupa lugar, salvo que decirlo ayude.
function Bloque({ titulo, n, ver, vacio, children }) {
  if (!n && !vacio) return null;
  return (
    <section className="panel">
      <div className="titulo-panel"><h2>{titulo}</h2>{n > 0 && <button className="enlace" onClick={ver}>{n > TOPE ? `Ver los ${n}` : 'Ver todo'}</button>}</div>
      {n ? <div className="lista">{children}</div> : <p className="suave">{vacio}</p>}
    </section>
  );
}

function Fila({ r, titulo, detalle, children }) {
  return (
    <div className="fila con-accion">
      <button className="medio" onClick={() => ir('orden', r.id)}><span className="t">{titulo || r.vehicle || 'Vehículo'} {!titulo && <Patente p={r.plate} />}</span><span className="d recorte-2">{titulo && `${r.vehicle || 'Vehículo'}. `}{detalle}</span></button>
      {children}
    </div>
  );
}
