import { useDeferredValue, useMemo, useState } from 'react';
import { ScanLine, Plus, X, Building2, User } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { crearOrden, actualizarOrden, crearPresupuesto, actualizarPresupuesto, guardarTurno, guardarCliente, guardarVehiculo } from '../nucleo/acciones';
import { normalizarPatente, formatearPatente, descripcionVehiculo, esOrganismo, buscar, num, plata, totalItems, itemsLimpios, juntar } from '../nucleo/reglas';
import { Cabecera, Campo, Plata, Patente, Pestanas, Vacio } from '../ui/piezas';
import EditorItems from '../ui/EditorItems';
import { ElegirArmado } from '../ui/Armados';
import { baseDe } from '../nucleo/trabajos';
import { hallazgos, textoHallazgo } from '../nucleo/proceso';
import { escanear, hacer, avisar } from '../ui/avisos';
import { reemplazar, useCompu } from '../ui/ruta';
import { verPresupuesto } from '../nucleo/imprimir';

const FRECUENTES = ['Electricidad', 'Ruido', 'Pérdida', 'Diagnóstico'];

// desde: una patente, un turno (t:id) o una orden con cosas para presupuestar (o:id).
export default function FormOrden({ tipo, id, patente: desde = '' }) {
  const repairs = useDato('repairs'), budgets = useDato('budgets'), vehicles = useDato('vehicles'), clients = useDato('clients');
  const empresas = useDato('config').tallerConfig?.empresas || [];
  const esOrden = tipo === 'orden';
  const turno = useDato('appointments').find(t => desde === `t:${t.id}`);
  const deOrden = desde.startsWith('o:') && repairs.find(r => r.id === desde.slice(2));
  const patente = turno || deOrden ? '' : /^[to]:/.test(desde) ? '' : desde;
  const original = id && (esOrden ? repairs : budgets).find(x => x.id === id);

  const [f, setF] = useState(() => {
    const o = original || (deOrden ? { plate: deOrden.plate, vehicle: deOrden.vehicle, km: deOrden.km, interno: deOrden.interno, dependencia: deOrden.dependencia, clientId: deOrden.clientId, clientName: deOrden.clientName, description: hallazgos(deOrden).map(textoHallazgo).join('\n') }
      : turno ? { plate: turno.plate, vehicle: turno.vehicle, clientId: turno.clientId, description: turno.motivo } : {});
    const items = [...(o.partsUsed || []), ...(o.extras || []).map(e => ({ name: e.desc, qty: Number(e.qty) || 1, cost: e.price }))];
    return { plate: o.plate || formatearPatente(patente), vehicle: o.vehicle || '', km: o.km || '', interno: o.interno || '', dependencia: o.dependencia || '', clientId: o.clientId || '', clientName: o.clientName || '',
      description: o.description || '', notes: o.notes || '', items, laborCost: o.laborCost || '', empresaId: o.empresaId || empresas[0]?.id || '1', showDetail: o.showDetail !== false };
  });
  const jobs = useDato('jobs');
  // Trabajos armados que se sumaron. Si después se borra su texto, dejan de contar.
  const [armados, setArmados] = useState(() => (original?.trabajos || []).map(x => ({ id: x, description: (jobs.find(j => j.id === x) || jobs.find(j => j.base === x) || baseDe(x))?.description })));
  const vigentes = armados.filter(a => a.description && f.description.includes(a.description));
  const [auto, setAuto] = useState({ make: '', model: '', year: '' });
  const [nuevo, setNuevo] = useState(() => (turno && !turno.clientId && turno.clientName ? { name: turno.clientName, phone: turno.phone || '', tipo: 'particular' } : null)); // cliente nuevo
  const [qCliente, setQCliente] = useState('');
  const [conPrecio, setConPrecio] = useState(!esOrden || !!original);
  const [err, setErr] = useState({});
  const [ocupado, setOcupado] = useState(false);
  const compu = useCompu();
  // Si el presupuesto ya tiene una orden abierta con los mismos renglones, los cambios pueden pasar también ahí.
  const orden = !esOrden && original?.repairId && repairs.find(r => r.id === original.repairId && r.status !== 'entregado');
  const renglones = x => JSON.stringify([itemsLimpios([...(x.partsUsed || []), ...(x.extras || []).map(e => ({ name: e.desc, qty: e.qty || 1, cost: e.price }))]), num(x.laborCost)]);
  const [tambien, setTambien] = useState(() => !!orden && renglones(orden) === renglones(original));
  const set = c => { setF(x => ({ ...x, ...c })); setErr({}); };

  const placa = normalizarPatente(f.plate);
  const vehiculo = useMemo(() => (placa.length >= 6 ? vehicles.find(v => normalizarPatente(v.plate) === placa) : null), [placa, vehicles]);
  const abierta = esOrden && !original && placa.length >= 6 && repairs.find(r => r.status !== 'entregado' && normalizarPatente(r.plate) === placa);
  // Auto conocido: su dueño se completa solo, salvo que se elija otro.
  const delAuto = !original && vehiculo && clients.find(c => c.id === vehiculo.clientId);
  const cliente = clients.find(c => c.id === f.clientId) || (!nuevo && f.clientId !== null && delAuto) || null;
  const organismo = nuevo ? nuevo.tipo === 'organismo' : esOrganismo(cliente || { name: f.clientName });
  const interno = f.interno || vehiculo?.interno || '', dependencia = f.dependencia || vehiculo?.dependencia || '';
  const total = totalItems(f.items.map(i => ({ qty: num(i.qty), cost: num(i.cost) }))) + num(f.laborCost);

  const sinPrecio = conPrecio ? f.items.filter(i => i.name?.trim() && !num(i.cost)).length : 0;

  if (id && !original) return <Vacio titulo="No encontramos lo que buscás" />;

  const guardar = async e => {
    e.preventDefault();
    const er = {};
    if (!placa && !f.vehicle && !auto.make.trim() && !auto.model.trim()) er.plate = 'Poné la patente o qué auto es.';
    if (!cliente && !nuevo?.name.trim() && !f.clientName) er.cliente = 'Elegí un cliente o cargá uno nuevo.';
    if (!f.description.trim()) er.description = esOrden ? 'Contá qué hay que hacer.' : 'Contá qué incluye.';
    if (f.items.some(i => !i.name?.trim())) er.items = 'Hay un repuesto sin nombre.';
    setErr(er);
    if (Object.keys(er).length) { avisar(Object.values(er)[0], 'error'); return; }
    setOcupado(true);
    const destino = await hacer(async () => {
      let c = cliente;
      if (!c && nuevo) c = { ...nuevo, name: nuevo.name.trim() };
      if (c && !c.id) c.id = await guardarCliente(c);
      const datosAuto = { km: f.km, interno, dependencia };
      let vehicleId = vehiculo?.id || original?.vehicleId || '', vehicle = (vehiculo && descripcionVehiculo(vehiculo)) || f.vehicle || descripcionVehiculo(auto);
      if (original && f.vehicle && normalizarPatente(original.plate) === placa) vehicle = f.vehicle;
      if (vehiculo) {
        const cambios = Object.fromEntries(Object.entries(datosAuto).filter(([k, v]) => v && v !== vehiculo[k]));
        if (!clients.some(x => x.id === vehiculo.clientId) && c?.id) Object.assign(cambios, { clientId: c.id, clientName: c.name });
        if (Object.keys(cambios).length) await guardarVehiculo({ id: vehiculo.id, ...cambios });
      } else if (placa || auto.make || auto.model || (!original && f.vehicle)) {
        if (!original || normalizarPatente(original.plate) !== placa) vehicleId = await guardarVehiculo({ ...(auto.make || auto.model ? auto : { make: f.vehicle }), plate: formatearPatente(f.plate), clientId: c?.id || '', clientName: c?.name || f.clientName, ...datosAuto });
      }
      const datos = { plate: formatearPatente(f.plate), vehicle, vehicleId, ...datosAuto, km: f.km || vehiculo?.km || '', clientId: c?.id || '', clientName: c?.name || f.clientName, clientPhone: c?.phone || original?.clientPhone || '',
        description: f.description.trim(), notes: f.notes.trim(), partsUsed: itemsLimpios(f.items), laborCost: num(f.laborCost), trabajos: vigentes.map(a => a.id) };
      const suyas = original?.tareas || [], tareas = [...new Set(vigentes.flatMap(a => a.tareas || []))].filter(t => !suyas.some(x => x.t === t)).map(t => ({ t, ok: false }));
      if (esOrden && tareas.length) datos.tareas = [...suyas, ...tareas];
      if (esOrden) { if (original) { await actualizarOrden(id, datos); return ['orden', id]; } const nueva = await crearOrden({ ...datos, ...(turno?.mecanico ? { mecanico: turno.mecanico } : {}) }); if (turno) await guardarTurno({ id: turno.id, estado: 'llego', repairId: nueva }); return ['orden', nueva]; }
      const p = { ...datos, empresaId: f.empresaId, showDetail: f.showDetail, extras: [] };
      if (original) {
        await actualizarPresupuesto(id, p);
        if (orden && tambien) await actualizarOrden(orden.id, datos);
        return ['presupuesto', id]; }
      return ['presupuesto', await crearPresupuesto(p)];
    }, original ? 'Cambios guardados' : esOrden ? 'Orden abierta' : 'Presupuesto guardado');
    if (destino) reemplazar(...destino); else setOcupado(false);
  };

  const sugeridos = qCliente.trim() ? clients.filter(c => buscar(qCliente, c.name, c.phone)).slice(0, 5) : [];
  const titulo = esOrden ? (original ? 'Editar orden' : 'Entra un auto') : (original ? 'Editar presupuesto' : 'Nuevo presupuesto');

  return (
    <form className={esOrden ? 'editor' : 'editor con-papel'} onSubmit={guardar} noValidate>
      <Cabecera titulo={titulo} atras={[esOrden ? 'taller' : 'presupuestos']} />
      <div className="editor-cuerpo">
      <div className="pila editor-campos">
        <section className="panel formulario">
          <Campo etiqueta="Patente" error={err.plate}>
            <span className="con-boton">
              <input className="patente-input" value={f.plate} onChange={e => set({ plate: e.target.value })} onBlur={() => set({ plate: formatearPatente(f.plate) })} placeholder="AE 512 KD" autoComplete="off" autoCapitalize="characters" spellCheck="false" autoFocus={!original && !desde} />
              <button type="button" className="btn gris" onClick={() => escanear({ alPatente: p => set({ plate: formatearPatente(p) }) })} aria-label="Leer patente con la cámara"><ScanLine /></button>
            </span>
          </Campo>
          {abierta && <div className="alerta"><span>Este auto ya tiene una orden abierta. <button type="button" className="enlace" style={{ minHeight: 0 }} onClick={() => reemplazar('orden', abierta.id)}>Ver esa orden</button></span></div>}
          {vehiculo ? (
            <div className="elegido"><span className="medio"><b>{descripcionVehiculo(vehiculo) || f.vehicle || 'Vehículo'}</b><br /><span className="suave chica">Ya pasó por el taller</span></span><Patente p={vehiculo.plate} /></div>
          ) : original?.vehicle || ((turno || deOrden) && f.vehicle) || (turno?.vehicle && !vehiculo) ? (
            <Campo etiqueta="Vehículo"><input value={f.vehicle} onChange={e => set({ vehicle: e.target.value })} /></Campo>
          ) : (
            <div className="trio">
              <Campo etiqueta="Marca"><input value={auto.make} onChange={e => setAuto({ ...auto, make: e.target.value })} placeholder="Ford" list="marcas" /></Campo>
              <Campo etiqueta="Modelo"><input value={auto.model} onChange={e => setAuto({ ...auto, model: e.target.value })} placeholder="Ranger" /></Campo>
              <Campo etiqueta="Año"><input inputMode="numeric" value={auto.year} onChange={e => setAuto({ ...auto, year: e.target.value })} placeholder="2020" /></Campo>
              <datalist id="marcas">{[...new Set([...vehicles.map(v => v.make?.trim()), 'Ford', 'Fiat', 'Volkswagen', 'Chevrolet', 'Renault', 'Peugeot', 'Toyota', 'Citroën', 'Mercedes-Benz', 'Iveco'])].filter(Boolean).map(m => <option key={m} value={m} />)}</datalist>
            </div>
          )}
          <Campo etiqueta="Kilómetros"><input inputMode="numeric" value={f.km} onChange={e => set({ km: e.target.value })} placeholder={vehiculo?.km ? `La última vez: ${vehiculo.km}` : ''} /></Campo>
        </section>

        <section className="panel formulario">
          <h2 style={{ margin: 0 }}>Cliente</h2>
          {cliente || (original && f.clientName && !nuevo && f.clientId !== null) ? (
            <div className="elegido"><span className="medio"><b>{cliente?.name || f.clientName}</b>{cliente?.phone && <><br /><span className="suave chica">{cliente.phone}</span></>}</span>
              <button type="button" className="btn chico" onClick={() => { set({ clientId: null, clientName: '' }); }}>Cambiar</button></div>
          ) : nuevo ? (
            <>
              <div className="con-boton" style={{ alignItems: 'end' }}>
                <Campo etiqueta="Nombre" error={err.cliente} className="crece"><input value={nuevo.name} onChange={e => { setNuevo({ ...nuevo, name: e.target.value }); setErr({}); }} autoFocus /></Campo>
                <button type="button" className="icono-btn" onClick={() => setNuevo(null)} aria-label="Cancelar cliente nuevo"><X /></button>
              </div>
              <Campo etiqueta="Teléfono"><input type="tel" value={nuevo.phone} onChange={e => setNuevo({ ...nuevo, phone: e.target.value })} /></Campo>
              <Pestanas etiqueta="Tipo de cliente" valor={nuevo.tipo} cambiar={t => setNuevo({ ...nuevo, tipo: t })} opciones={[{ id: 'particular', titulo: 'Particular' }, { id: 'organismo', titulo: 'Municipalidad u organismo' }]} />
            </>
          ) : (
            <>
              <Campo etiqueta="Buscar por nombre o teléfono" error={err.cliente}><input value={qCliente} onChange={e => { setQCliente(e.target.value); setErr({}); }} autoComplete="off" /></Campo>
              <div className="sugerencias">
                {(qCliente.trim() ? sugeridos : clients.filter(esOrganismo).slice(0, 2)).map(c => (
                  <button type="button" className="fila" key={c.id} onClick={() => { set({ clientId: c.id, clientName: c.name }); setQCliente(''); }}>
                    {esOrganismo(c) ? <Building2 /> : <User />}<span className="medio"><span className="t">{c.name}</span>{c.phone && <span className="d">{c.phone}</span>}</span></button>
                ))}
                <button type="button" className="fila" onClick={() => setNuevo({ name: qCliente.trim(), phone: '', tipo: /municip/i.test(qCliente) ? 'organismo' : 'particular' })}><Plus /><span className="medio">Cliente nuevo{qCliente.trim() && <>: <b>{qCliente.trim()}</b></>}</span></button>
              </div>
            </>
          )}
          {organismo && (
            <div className="par">
              <Campo etiqueta="N.º de interno"><input value={interno} onChange={e => set({ interno: e.target.value })} /></Campo>
              <Campo etiqueta="Dependencia"><input value={dependencia} onChange={e => set({ dependencia: e.target.value })} /></Campo>
            </div>
          )}
        </section>

        <section className="panel formulario">
          <Campo etiqueta={esOrden ? '¿Qué hay que hacer?' : '¿Qué incluye?'} error={err.description}><textarea value={f.description} onChange={e => set({ description: e.target.value })} placeholder="Patina el embrague en cuarta y quinta" /></Campo>
          {!f.description && <div className="opciones">{FRECUENTES.map(x => <button type="button" key={x} onClick={() => set({ description: x })}>{x}</button>)}</div>}
          <ElegirArmado vehiculo={vehiculo || auto} puestos={vigentes.map(a => a.id)} alElegir={a => { setConPrecio(true); setArmados(l => [...l.filter(x => x.id !== a.id), a]); set({ items: juntar(f.items, a.items), laborCost: num(f.laborCost) + a.laborCost, description: f.description.includes(a.description) ? f.description : [f.description.trim(), a.description].filter(Boolean).join('\n') }); }} />
          {!conPrecio && <button type="button" className="btn gris" onClick={() => setConPrecio(true)}><Plus />Repuestos y precio</button>}
          {conPrecio && (
            <>
              <h2 style={{ fontSize: 17 }}>Repuestos</h2>
              <EditorItems items={f.items} cambiar={items => set({ items })} />
              {err.items && <span className="msj-error">{err.items}</span>}
              <Campo etiqueta="Mano de obra"><Plata valor={f.laborCost} cambiar={laborCost => set({ laborCost })} /></Campo>
            </>
          )}
          <Campo etiqueta="Notas internas" ayuda="No salen impresas."><textarea style={{ minHeight: 60 }} rows={2} value={f.notes} onChange={e => set({ notes: e.target.value })} /></Campo>
        </section>

        {!esOrden && (
          <section className="panel formulario">
            {orden && <label className="interruptor"><input type="checkbox" checked={tambien} onChange={e => setTambien(e.target.checked)} /><span>Pasar los cambios a la orden de trabajo<br /><span className="suave chica">{tambien ? 'La orden queda con estos mismos repuestos y precios.' : 'La orden queda como está.'}</span></span></label>}
            {empresas.length > 1 && <Campo etiqueta="Empresa que presupuesta"><select value={f.empresaId} onChange={e => set({ empresaId: e.target.value })}>{empresas.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></Campo>}
            <label className="interruptor"><input type="checkbox" checked={f.showDetail} onChange={e => set({ showDetail: e.target.checked })} />Mostrar el precio de cada repuesto al imprimir</label>
          </section>
        )}

        <div className="guardar">
          <div>{conPrecio ? <><span className="suave chica">Total</span><b>{plata(total)}</b>{sinPrecio > 0 && <span className="falta-precio">{sinPrecio === 1 ? 'Falta 1 precio' : `Faltan ${sinPrecio} precios`}</span>}</> : <span className="suave chica">El precio lo cargás cuando lo sepas</span>}</div>
          <button className="btn primario" disabled={ocupado}>{ocupado ? 'Guardando…' : original ? 'Guardar' : esOrden ? 'Abrir orden' : 'Guardar'}</button>
        </div>
      </div>
      {!esOrden && compu && <Papel b={{ ...original, ...f, budgetNumber: original?.budgetNumber, date: original?.date, clientName: cliente?.name || nuevo?.name || f.clientName, vehicle: original?.vehicle || (deOrden && !vehiculo) ? f.vehicle : (vehiculo && descripcionVehiculo(vehiculo)) || descripcionVehiculo(auto), interno: organismo ? interno : '', dependencia: organismo ? dependencia : '', partsUsed: itemsLimpios(f.items), extras: [], laborCost: num(f.laborCost) }} empresa={empresas.find(x => x.id === f.empresaId) || empresas[0]} />}
      </div>
    </form>
  );
}

// La hoja que recibe el cliente, actualizada mientras se escribe.
function Papel({ b, empresa }) {
  const html = useDeferredValue(verPresupuesto(b, empresa));
  return <aside className="papel" aria-label="Así se imprime"><iframe title="Vista previa del presupuesto" sandbox="" srcDoc={html} tabIndex={-1} /></aside>;
}
