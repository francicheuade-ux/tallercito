import { useMemo, useState } from 'react';
import { useDatos } from '../datos';
import { Icono, Patente, Campo, Contador, ir, volver, useAviso } from '../componentes/base';
import { ESTADOS, plata, totalItems, normalizarPatente, formatearPatente, descripcionVehiculo, esOrganismo, buscar } from '../util';
import { NoEncontrado } from './Trabajo';

const num = v => Number(String(v ?? '').replace(/\./g, '').replace(',', '.')) || 0;

// Formulario compartido: orden de trabajo y presupuesto usan los mismos datos.
export default function FormOrden({ tipo, id, patente = '' }) {
  const d = useDatos();
  const avisar = useAviso();
  const esTrabajo = tipo === 'trabajo';
  const original = id ? (esTrabajo ? d.repairs : d.budgets).find(x => x.id === id) : null;

  const [f, setF] = useState(() => ({
    plate: patente ? formatearPatente(patente) : '', vehicle: '', km: '', clientId: '', clientName: '', clientPhone: '', description: '', notes: '',
    partsUsed: [], laborCost: '', status: 'pendiente', vehicleId: '', interno: '', dependencia: '', empresaId: '1',
    ...(original || {}),
  }));
  const [nuevoAuto, setNuevoAuto] = useState({ make: '', model: '', year: '' });
  const [qCliente, setQCliente] = useState(original?.clientName || '');
  const [clienteNuevo, setClienteNuevo] = useState(null);
  const [qProd, setQProd] = useState('');
  const [errores, setErrores] = useState({});
  const [guardando, setGuardando] = useState(false);

  const set = cambios => { setF(x => ({ ...x, ...cambios })); setErrores({}); };

  const vehiculoEncontrado = useMemo(() => {
    const p = normalizarPatente(f.plate);
    return p.length >= 6 ? d.vehicles.find(v => normalizarPatente(v.plate) === p) : null;
  }, [f.plate, d.vehicles]);
  const vehiculoVinculado = d.vehicles.find(v => v.id === f.vehicleId);
  const cliente = d.clients.find(c => c.id === f.clientId);
  const organismo = clienteNuevo ? clienteNuevo.tipo === 'organismo' : esOrganismo(cliente) || /municip/i.test(f.clientName);

  const usarVehiculo = v => {
    const c = d.clients.find(x => x.id === v.clientId);
    set({ vehicleId: v.id, plate: v.plate, vehicle: descripcionVehiculo(v), km: f.km || v.km || '', interno: v.interno || '', dependencia: v.dependencia || '',
      ...(c ? { clientId: c.id, clientName: c.name, clientPhone: c.phone || '' } : {}) });
    if (c) setQCliente(c.name);
  };

  const sugerenciasCliente = qCliente && !f.clientId
    ? d.clients.filter(c => buscar(qCliente, c.name, c.phone)).slice(0, 6) : [];
  const sugerenciasProd = qProd
    ? d.inventory.filter(p => buscar(qProd, p.name, p.sku, p.barcode, p.location)).slice(0, 8) : [];

  const agregarItem = it => {
    set({ partsUsed: [...f.partsUsed, it] });
    setQProd('');
  };
  const cambiarItem = (i, cambios) => set({ partsUsed: f.partsUsed.map((it, j) => (j === i ? { ...it, ...cambios } : it)) });
  const quitarItem = i => set({ partsUsed: f.partsUsed.filter((_, j) => j !== i) });

  const total = totalItems(f.partsUsed) + num(f.laborCost);

  const guardar = async e => {
    e.preventDefault();
    const err = {};
    if (!normalizarPatente(f.plate) && !f.vehicle && !nuevoAuto.make) err.plate = 'Poné la patente o al menos qué vehículo es.';
    if (!f.clientId && !clienteNuevo?.name?.trim() && !qCliente.trim()) err.cliente = 'Elegí un cliente o creá uno nuevo.';
    if (!esTrabajo && !f.description.trim() && !f.partsUsed.length) err.description = 'Contá qué incluye el presupuesto.';
    if (Object.keys(err).length) { setErrores(err); return; }
    setGuardando(true);
    try {
      // Cliente
      let clientId = f.clientId, clientName = f.clientName, clientPhone = f.clientPhone;
      if (!clientId) {
        const c = clienteNuevo || { name: qCliente.trim(), phone: '', tipo: 'particular' };
        clientId = await d.guardarCliente({ name: c.name.trim(), phone: c.phone || '', tipo: c.tipo || 'particular' });
        clientName = c.name.trim(); clientPhone = c.phone || '';
      }
      // Vehículo
      let vehicleId = f.vehicleId || vehiculoEncontrado?.id || '';
      let vehicle = f.vehicle;
      if (!vehicleId && (normalizarPatente(f.plate) || nuevoAuto.make)) {
        vehicle = descripcionVehiculo(nuevoAuto) || f.vehicle;
        vehicleId = await d.guardarVehiculo({ ...nuevoAuto, plate: formatearPatente(f.plate), km: f.km, clientId, clientName, interno: f.interno, dependencia: f.dependencia });
      } else if (vehicleId) {
        const v = d.vehicles.find(x => x.id === vehicleId);
        if (v) {
          vehicle = vehicle || descripcionVehiculo(v);
          const cambios = {};
          if (f.km && f.km !== v.km) cambios.km = f.km;
          if (f.interno !== (v.interno || '')) cambios.interno = f.interno;
          if (f.dependencia !== (v.dependencia || '')) cambios.dependencia = f.dependencia;
          if (Object.keys(cambios).length) await d.guardarVehiculo({ id: v.id, ...cambios });
        }
      }
      const datos = {
        plate: formatearPatente(f.plate), vehicle, km: f.km, vehicleId, interno: f.interno, dependencia: f.dependencia,
        clientId, clientName, clientPhone, description: f.description, notes: f.notes,
        partsUsed: f.partsUsed.map(it => ({ ...it, qty: num(it.qty) || 1, cost: num(it.cost) })), laborCost: num(f.laborCost),
      };
      if (esTrabajo) {
        if (original) { await d.actualizarTrabajo(original.id, { ...datos, status: f.status }); avisar('Trabajo actualizado'); ir('trabajo', original.id); }
        else { const { id: nuevo, orderNumber } = await d.crearTrabajo({ ...datos, status: f.status }); avisar(`Orden ${orderNumber.replace('ORD-', '')} abierta`); ir('trabajo', nuevo); }
      } else {
        if (original) { await d.actualizarPresupuesto(original.id, { ...datos, empresaId: f.empresaId }); avisar('Presupuesto actualizado'); ir('presupuesto', original.id); }
        else { const nuevo = await d.crearPresupuesto({ ...datos, empresaId: f.empresaId }); avisar('Presupuesto guardado'); ir('presupuesto', nuevo); }
      }
    } catch (er) {
      console.error(er);
      avisar('No se pudo guardar. Revisá la conexión y probá de nuevo.', 'error');
      setGuardando(false);
    }
  };

  if (id && !original) return <NoEncontrado />;
  const titulo = esTrabajo ? (original ? 'Editar trabajo' : 'Entra un auto') : (original ? 'Editar presupuesto' : 'Nuevo presupuesto');
  const empresas = d.taller.empresas || [];

  return (
    <section aria-label={titulo}>
      <button className="volver" onClick={() => volver(esTrabajo ? 'taller' : 'presupuestos')}><Icono n="atras" chico />Volver</button>
      <div className="encabezado"><div><h1>{titulo}</h1></div></div>
      <form className="ficha" onSubmit={guardar} noValidate>
        <div style={{ display: 'grid', gap: 16, alignContent: 'start' }}>
          <div className="bloque formulario">
            <h2>Vehículo</h2>
            <Campo etiqueta="Patente" error={errores.plate}>
              <input className="patente-input" value={f.plate} onChange={e => set({ plate: e.target.value, vehicleId: '' })} placeholder="AE 512 KD" autoComplete="off" />
            </Campo>
            {vehiculoEncontrado && !f.vehicleId && (
              <div className="sugerencias">
                <button type="button" onClick={() => usarVehiculo(vehiculoEncontrado)}>
                  <Patente p={vehiculoEncontrado.plate} />
                  <span><strong>{descripcionVehiculo(vehiculoEncontrado) || 'Vehículo'}</strong><br /><span className="nota">{vehiculoEncontrado.clientName}. Tocá para usar sus datos.</span></span>
                </button>
              </div>
            )}
            {vehiculoVinculado ? (
              <p className="nota">{descripcionVehiculo(vehiculoVinculado) || f.vehicle}, de {vehiculoVinculado.clientName || 'sin cliente'}.</p>
            ) : !vehiculoEncontrado && (
              <div className="fila-campos tres">
                <Campo etiqueta="Marca"><input value={nuevoAuto.make} onChange={e => setNuevoAuto(a => ({ ...a, make: e.target.value }))} placeholder="Ford" /></Campo>
                <Campo etiqueta="Modelo"><input value={nuevoAuto.model} onChange={e => setNuevoAuto(a => ({ ...a, model: e.target.value }))} placeholder="Ranger" /></Campo>
                <Campo etiqueta="Año"><input inputMode="numeric" value={nuevoAuto.year} onChange={e => setNuevoAuto(a => ({ ...a, year: e.target.value }))} placeholder="2019" /></Campo>
              </div>
            )}
            <div className="fila-campos">
              <Campo etiqueta="Kilómetros"><input inputMode="numeric" value={f.km} onChange={e => set({ km: e.target.value })} /></Campo>
              {organismo && <Campo etiqueta="N.º de interno"><input value={f.interno} onChange={e => set({ interno: e.target.value })} placeholder="34" /></Campo>}
            </div>
            {organismo && <Campo etiqueta="Dependencia"><input value={f.dependencia} onChange={e => set({ dependencia: e.target.value })} placeholder="Obras Públicas" /></Campo>}
          </div>

          <div className="bloque formulario">
            <h2>Cliente</h2>
            {f.clientId ? (
              <div className="cliente">
                <div><strong>{f.clientName}</strong>{cliente?.phone && <div className="nota">{cliente.phone}</div>}</div>
                <button type="button" className="btn tenue chico" onClick={() => { set({ clientId: '', clientName: '' }); setQCliente(''); }}>Cambiar</button>
              </div>
            ) : clienteNuevo ? (
              <>
                <Campo etiqueta="Nombre" error={errores.cliente}><input value={clienteNuevo.name} onChange={e => setClienteNuevo(c => ({ ...c, name: e.target.value }))} /></Campo>
                <Campo etiqueta="Teléfono"><input type="tel" value={clienteNuevo.phone} onChange={e => setClienteNuevo(c => ({ ...c, phone: e.target.value }))} placeholder="3329 61-7754" /></Campo>
                <div className="seg-claro" role="group" aria-label="Tipo de cliente">
                  <button type="button" aria-pressed={clienteNuevo.tipo === 'particular'} onClick={() => setClienteNuevo(c => ({ ...c, tipo: 'particular' }))}>Particular</button>
                  <button type="button" aria-pressed={clienteNuevo.tipo === 'organismo'} onClick={() => setClienteNuevo(c => ({ ...c, tipo: 'organismo' }))}>Municipalidad u organismo</button>
                </div>
                <button type="button" className="btn tenue chico" onClick={() => setClienteNuevo(null)}>Buscar uno existente</button>
              </>
            ) : (
              <>
                <Campo etiqueta="Buscar cliente" error={errores.cliente}>
                  <input value={qCliente} onChange={e => { setQCliente(e.target.value); setErrores({}); }} placeholder="Nombre o teléfono" autoComplete="off" />
                </Campo>
                {sugerenciasCliente.length > 0 && (
                  <div className="sugerencias">
                    {sugerenciasCliente.map(c => (
                      <button type="button" key={c.id} onClick={() => { set({ clientId: c.id, clientName: c.name, clientPhone: c.phone || '' }); setQCliente(c.name); }}>
                        <span className="inicial">{(c.name || '?')[0]}</span><span><strong>{c.name}</strong><br /><span className="nota">{c.phone}</span></span>
                      </button>
                    ))}
                  </div>
                )}
                <button type="button" className="btn tenue chico" onClick={() => setClienteNuevo({ name: qCliente, phone: '', tipo: /municip/i.test(qCliente) ? 'organismo' : 'particular' })}><Icono n="mas" chico />Cliente nuevo</button>
              </>
            )}
          </div>
        </div>

        <div style={{ display: 'grid', gap: 16, alignContent: 'start' }}>
          <div className="bloque formulario">
            <h2>{esTrabajo ? 'Qué se hace' : 'Qué incluye'}</h2>
            <Campo etiqueta={esTrabajo ? 'Qué pidió o qué tiene' : 'Descripción'} error={errores.description}>
              <textarea value={f.description} onChange={e => set({ description: e.target.value })} placeholder="Ej.: Cambio de embrague. Patina en cuarta y quinta." />
            </Campo>

            {f.partsUsed.length > 0 && (
              <table className="items">
                <tbody>
                  {f.partsUsed.map((it, i) => (
                    <tr key={i}>
                      <td>
                        {it.id ? it.name : <input className="mini" value={it.name} onChange={e => cambiarItem(i, { name: e.target.value })} placeholder="Repuesto o servicio" aria-label="Descripción del ítem" />}
                        <div className="acciones-fila" style={{ alignItems: 'center' }}>
                          <Contador valor={num(it.qty) || 1} cambiar={q => cambiarItem(i, { qty: q })} min={1} etiqueta="unidades" />
                          <button type="button" className="quitar" onClick={() => quitarItem(i)}>Quitar</button>
                        </div>
                      </td>
                      <td style={{ width: 130 }}>
                        <input className="mini num" inputMode="decimal" value={it.cost} onChange={e => cambiarItem(i, { cost: e.target.value })} aria-label="Precio por unidad" style={{ textAlign: 'right' }} />
                        <div className="cant">{plata(num(it.cost) * (num(it.qty) || 1))}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <Campo etiqueta="Agregar repuesto" ayuda="Buscá en tu stock o escribí uno que no tengas.">
              <input value={qProd} onChange={e => setQProd(e.target.value)} placeholder="Nombre, código o ubicación" autoComplete="off" />
            </Campo>
            {qProd && (
              <div className="sugerencias">
                {sugerenciasProd.map(p => (
                  <button type="button" key={p.id} onClick={() => agregarItem({ id: p.id, name: p.name, qty: 1, cost: p.salePrice || p.cost || 0 })}>
                    <span style={{ flex: 1 }}><strong>{p.name}</strong><br /><span className="nota">Quedan {p.quantity ?? 0}{p.location ? `, en ${p.location}` : ''}. {plata(p.salePrice || p.cost)}</span></span>
                  </button>
                ))}
                <button type="button" onClick={() => agregarItem({ name: qProd, qty: 1, cost: '' })}><Icono n="mas" chico /><span>Agregar "{qProd}" sin stock</span></button>
              </div>
            )}

            <Campo etiqueta="Mano de obra"><input inputMode="decimal" value={f.laborCost} onChange={e => set({ laborCost: e.target.value })} placeholder="$" /></Campo>
            <div className="totales"><div className="total"><span>Total</span><span className="num">{plata(total)}</span></div></div>
          </div>

          <div className="bloque formulario">
            {esTrabajo ? (
              <Campo etiqueta="Estado">
                <select value={f.status} onChange={e => set({ status: e.target.value })}>
                  {ESTADOS.map(e => <option key={e.id} value={e.id}>{e.paso}</option>)}
                </select>
              </Campo>
            ) : empresas.length > 1 && (
              <Campo etiqueta="Empresa que presupuesta">
                <select value={f.empresaId} onChange={e => set({ empresaId: e.target.value })}>
                  {empresas.map(e => <option key={e.id} value={e.id}>{e.nombre}</option>)}
                </select>
              </Campo>
            )}
            <Campo etiqueta="Notas internas" ayuda="No las ve el cliente."><textarea value={f.notes} onChange={e => set({ notes: e.target.value })} /></Campo>
          </div>

          <div className="pie-form">
            <button type="button" className="btn tenue" onClick={() => volver(esTrabajo ? 'taller' : 'presupuestos')}>Cancelar</button>
            <button type="submit" className="btn principal" disabled={guardando}>{guardando ? 'Guardando…' : esTrabajo ? (original ? 'Guardar cambios' : 'Abrir orden') : (original ? 'Guardar cambios' : 'Guardar presupuesto')}</button>
          </div>
        </div>
      </form>
    </section>
  );
}
