import { useDeferredValue, useMemo, useRef, useState } from 'react';
import { ScanLine, Plus } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { guardarJuntos, crearPresupuesto, guardarCliente, guardarVehiculo } from '../nucleo/acciones';
import { normalizarPatente, formatearPatente, descripcionVehiculo, esOrganismo, num, plata } from '../nucleo/reglas';
import { Cabecera, Campo, Patente, Recuperado, Vacio } from '../ui/piezas';
import ElegirCliente from '../ui/ElegirCliente';
import EditorPrecio from '../ui/EditorPrecio';
import CambiarTambien from '../ui/CambiarTambien';
import { useUnidos } from '../ui/usePrecio';
import { guardable, precioDe, totalPrecio } from '../nucleo/precio';
import { baseDe } from '../nucleo/trabajos';
import { hallazgos, textoHallazgo } from '../nucleo/proceso';
import { escanear, hacer, avisar } from '../ui/avisos';
import { irAlError } from '../ui/errores';
import { useBorrador } from '../ui/useBorrador';
import { leerBorrador } from '../nucleo/borrador';
import { reemplazar, useCompu } from '../ui/ruta';
import { lista } from '../nucleo/config';
import { verPresupuesto } from '../nucleo/imprimir';
import { disenoDe } from '../nucleo/diseno';


// Edita una orden o un presupuesto, o arma un presupuesto nuevo. Las órdenes nuevas entran por Entra.jsx.
// desde: una patente o una orden con cosas para presupuestar (o:id).
export default function FormOrden(p) {
  const [vez, setVez] = useState(0);
  return <Formulario key={vez} {...p} deCero={() => setVez(vez + 1)} />;
}

function Formulario({ tipo, id, patente: desde = '', deCero }) {
  const repairs = useDato('repairs'), budgets = useDato('budgets'), vehicles = useDato('vehicles'), clients = useDato('clients');
  const empresas = useDato('config').tallerConfig?.empresas || [];
  const esOrden = tipo === 'orden';
  const deOrden = desde.startsWith('o:') && repairs.find(r => r.id === desde.slice(2));
  const patente = desde.startsWith('o:') ? '' : desde;
  const original = id && (esOrden ? repairs : budgets).find(x => x.id === id);

  const form = useRef(null);
  const [limpio] = useState(() => {
    const o = original || (deOrden ? { plate: deOrden.plate, vehicle: deOrden.vehicle, km: deOrden.km, interno: deOrden.interno, dependencia: deOrden.dependencia, clientId: deOrden.clientId, clientName: deOrden.clientName, description: hallazgos(deOrden).map(textoHallazgo).join('\n') } : {});
    return { plate: o.plate || formatearPatente(patente), vehicle: o.vehicle || '', km: o.km || '', interno: o.interno || '', dependencia: o.dependencia || '', clientId: o.clientId || '', clientName: o.clientName || '',
      description: o.description || '', notes: o.notes || '', precio: precioDe(o), empresaId: o.empresaId || empresas[0]?.id || '1' };
  });
  const clave = `${tipo}:${id || desde || 'nuevo'}`, base = JSON.stringify(limpio);
  const [b] = useState(() => leerBorrador(clave, base));
  const [f, setF] = useState(b?.f || limpio);
  const jobs = useDato('jobs');
  // Trabajos armados que se sumaron. Si después se borra su texto, dejan de contar.
  const [armados, setArmados] = useState(() => b?.armados || (original?.trabajos || []).map(x => ({ id: x, description: (jobs.find(j => j.id === x) || jobs.find(j => j.base === x) || baseDe(x))?.description })));
  const vigentes = armados.filter(a => a.description && f.description.includes(a.description));
  const [auto, setAuto] = useState(b?.auto || { make: '', model: '', year: '' });
  const [nuevo, setNuevo] = useState(b?.nuevo || null); // cliente nuevo
  const terminado = useBorrador(clave, base, { f, armados, auto, nuevo }, b);
  const [err, setErr] = useState({});
  const [ocupado, setOcupado] = useState(false);
  const compu = useCompu();
  // La orden y su presupuesto cambian juntos, salvo que alguno ya esté comprometido.
  const unidos = useUnidos({ [esOrden ? 'r' : 'b']: original });
  const [tambien, setTambien] = useState(!!unidos && !unidos.motivo);
  const set = c => { setF(x => ({ ...x, ...c })); setErr({}); };

  const placa = normalizarPatente(f.plate);
  const vehiculo = useMemo(() => (placa.length >= 6 ? vehicles.find(v => normalizarPatente(v.plate) === placa) : null), [placa, vehicles]);
  // La tablet deja empezar sin saber qué auto es: el nombre se puede poner después.
  const sinNombre = vehiculo && !descripcionVehiculo(vehiculo).trim();
  // Auto conocido: su dueño se completa solo, salvo que se elija otro.
  const delAuto = !original && vehiculo && clients.find(c => c.id === vehiculo.clientId);
  const cliente = clients.find(c => c.id === f.clientId) || (!nuevo && f.clientId !== null && delAuto) || null;
  const organismo = nuevo ? nuevo.tipo === 'organismo' : esOrganismo(cliente || { name: f.clientName });
  const interno = f.interno || vehiculo?.interno || '', dependencia = f.dependencia || vehiculo?.dependencia || '';
  const total = totalPrecio(f.precio);

  const sinPrecio = !f.precio.solo ? f.precio.items.filter(i => i.name?.trim() && !num(i.cost)).length : 0;

  if (id && !original) return <Vacio titulo="No encontramos lo que buscás" />;

  const guardar = async e => {
    e.preventDefault();
    const er = {};
    if (!placa && !f.vehicle && !auto.make.trim() && !auto.model.trim()) er.plate = 'Poné la patente o qué auto es.';
    if (!esOrden && !cliente && !nuevo?.name.trim() && !f.clientName) er.cliente = 'Elegí un cliente o cargá uno nuevo.';
    if (esOrden && !cliente && nuevo?.phone.trim() && !nuevo.name.trim()) er.cliente = 'Poné el nombre del cliente.';
    if (!esOrden && !f.description.trim()) er.description = 'Contá qué incluye.';
    if (f.precio.items.some(i => !i.name?.trim())) er.items = 'Hay un repuesto sin nombre.';
    setErr(er);
    if (Object.keys(er).length) { avisar(Object.values(er)[0], 'error'); irAlError(form.current); return; }
    setOcupado(true);
    const destino = await hacer(async () => {
      let c = cliente;
      if (!c && nuevo?.name.trim()) c = { ...nuevo, name: nuevo.name.trim() };
      // Tocó Cambiar y no eligió otro: queda el que estaba.
      const antes = original && f.clientId === null && !c ? original : null;
      if (antes) c = clients.find(x => x.id === antes.clientId) || null;
      if (c && !c.id) c.id = await guardarCliente(c);
      const datosAuto = { km: f.km, interno, dependencia };
      let vehicleId = vehiculo?.id || original?.vehicleId || '', vehicle = (vehiculo && descripcionVehiculo(vehiculo)) || f.vehicle || descripcionVehiculo(auto);
      if (original && f.vehicle && normalizarPatente(original.plate) === placa) vehicle = f.vehicle;
      if (vehiculo) {
        const cambios = Object.fromEntries(Object.entries({ ...datosAuto, ...(sinNombre ? auto : {}) }).filter(([k, v]) => v && v !== vehiculo[k]));
        if (!clients.some(x => x.id === vehiculo.clientId) && c?.id) Object.assign(cambios, { clientId: c.id, clientName: c.name });
        if (Object.keys(cambios).length) await guardarVehiculo({ id: vehiculo.id, ...cambios });
      } else if (placa || auto.make || auto.model || (!original && f.vehicle)) {
        if (!original || normalizarPatente(original.plate) !== placa) vehicleId = await guardarVehiculo({ ...(auto.make || auto.model ? auto : { make: f.vehicle }), plate: formatearPatente(f.plate), clientId: c?.id || '', clientName: c?.name || f.clientName, ...datosAuto });
      }
      const datos = { plate: formatearPatente(f.plate), vehicle, vehicleId, ...datosAuto, km: f.km || vehiculo?.km || '', clientId: c?.id || '', clientName: c?.name || antes?.clientName || f.clientName, clientPhone: c?.phone || original?.clientPhone || '',
        description: f.description.trim(), notes: f.notes.trim(), ...guardable(f.precio), trabajos: vigentes.map(a => a.id) };
      // Al otro le pasa todo menos las notas, y el texto solo si era el mismo.
      const compartido = o => { const { notes: _n, tareas: _t, description, ...d } = datos; return (o.description || '') === (original.description || '') ? { ...d, description } : d; };
      const suyas = original?.tareas || [], tareas = [...new Set(vigentes.flatMap(a => a.tareas || []))].filter(t => !suyas.some(x => x.t === t)).map(t => ({ t, ok: false }));
      if (esOrden && tareas.length) datos.tareas = [...suyas, ...tareas];
      if (esOrden) { await guardarJuntos({ r: { id, datos }, b: tambien && { id: unidos.b.id, datos: compartido(unidos.b) } }); return ['orden', id]; }
      const p = { ...datos, empresaId: f.empresaId };
      if (original) { await guardarJuntos({ b: { id, datos: p }, r: tambien && { id: unidos.r.id, datos: compartido(unidos.r) } }); return ['presupuesto', id]; }
      return ['presupuesto', await crearPresupuesto(p)];
    }, original ? 'Cambios guardados' : 'Presupuesto guardado');
    if (destino) { terminado(); reemplazar(...destino); } else setOcupado(false);
  };

  const titulo = esOrden ? 'Editar orden' : (original ? 'Editar presupuesto' : 'Nuevo presupuesto');

  return (
    <form ref={form} className={esOrden ? 'editor' : 'editor con-papel'} onSubmit={guardar} noValidate>
      <Cabecera titulo={titulo} atras={[esOrden ? 'taller' : 'presupuestos']} />
      <div className="editor-cuerpo">
      <div className="pila editor-campos">
        {b && <Recuperado deCero={() => { terminado(); deCero(); }} />}
        <section className="panel formulario">
          <Campo etiqueta="Patente" error={err.plate}>
            <span className="con-boton">
              <input className="patente-input" value={f.plate} onChange={e => set({ plate: e.target.value })} onBlur={() => set({ plate: formatearPatente(f.plate) })} placeholder="AE 512 KD" autoComplete="off" autoCapitalize="characters" spellCheck="false" autoFocus={!original && !desde} />
              <button type="button" className="btn gris" onClick={() => escanear({ alPatente: p => set({ plate: formatearPatente(p) }) })} aria-label="Leer patente con la cámara"><ScanLine /></button>
            </span>
          </Campo>
          {vehiculo && !(sinNombre && !f.vehicle) ? (
            <div className="elegido"><span className="medio"><b>{descripcionVehiculo(vehiculo) || f.vehicle || 'Vehículo'}</b><br /><span className="suave chica">Ya pasó por el taller</span></span><Patente p={vehiculo.plate} /></div>
          ) : original?.vehicle || (deOrden && f.vehicle) ? (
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
          <ElegirCliente cliente={cliente} nombre={original && !nuevo && f.clientId !== null ? f.clientName : ''} nuevo={nuevo} setNuevo={x => { setNuevo(x); setErr({}); }} error={err.cliente}
            elegir={c => set({ clientId: c?.id || null, clientName: c?.name || '' })} />
          {organismo && (
            <div className="par">
              <Campo etiqueta="N.º de interno"><input value={interno} onChange={e => set({ interno: e.target.value })} /></Campo>
              <Campo etiqueta="Dependencia"><input value={dependencia} onChange={e => set({ dependencia: e.target.value })} /></Campo>
            </div>
          )}
        </section>

        <section className="panel formulario">
          <Campo etiqueta={esOrden ? '¿Qué hay que hacer?' : '¿Qué incluye?'} error={err.description}><textarea value={f.description} onChange={e => set({ description: e.target.value })} placeholder="Patina el embrague en cuarta y quinta" /></Campo>
          {!f.description && <div className="opciones">{lista('frecuentes').map(x => <button type="button" key={x} onClick={() => set({ description: x })}>{x}</button>)}</div>}
          <>
              <h2 style={{ fontSize: 17 }}>Repuestos y precio</h2>
              <EditorPrecio p={f.precio} cambiar={precio => set({ precio })} x={{ ...original, id: id || '', plate: f.plate, vehicleId: vehiculo?.id || original?.vehicleId || '', vehicle: f.vehicle, description: f.description, trabajos: vigentes.map(a => a.id) }} vehiculo={vehiculo || auto} puestos={vigentes.map(a => a.id)}
                alElegir={(a, precio) => { setArmados(l => [...l.filter(y => y.id !== a.id), a]); set({ precio, description: f.description.includes(a.description) ? f.description : [f.description.trim(), a.description].filter(Boolean).join('\n') }); }} />
              {err.items && <span className="msj-error">{err.items}</span>}
          </>
          <Campo etiqueta="Notas internas" ayuda="No salen impresas."><textarea style={{ minHeight: 60 }} rows={2} value={f.notes} onChange={e => set({ notes: e.target.value })} /></Campo>
        </section>

        {!esOrden && (
          <section className="panel formulario">
            {empresas.length > 1 && <Campo etiqueta="Empresa que presupuesta"><select value={f.empresaId} onChange={e => set({ empresaId: e.target.value })}>{empresas.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></Campo>}
            <p className="suave chica">Cómo se ve la hoja lo cambiás después de guardar, en «Cambiar la hoja».</p>
          </section>
        )}

        {unidos && <section className="panel"><CambiarTambien unidos={unidos} esOrden={esOrden} valor={tambien} cambiar={setTambien} /></section>}
        <div className="guardar">
          <div><span className="suave chica">Total</span><b>{plata(total)}</b>{sinPrecio > 0 && <span className="falta-precio">{sinPrecio === 1 ? 'Falta 1 precio' : `Faltan ${sinPrecio} precios`}</span>}</div>
          <button className="btn primario" disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </div>
      {!esOrden && compu && <Papel b={{ ...original, ...f, budgetNumber: original?.budgetNumber, date: original?.date, clientName: cliente?.name || nuevo?.name || f.clientName, vehicle: original?.vehicle || (deOrden && !vehiculo) ? f.vehicle : (vehiculo && descripcionVehiculo(vehiculo)) || descripcionVehiculo(auto), interno: organismo ? interno : '', dependencia: organismo ? dependencia : '', ...guardable(f.precio) }} organismo={organismo} empresa={empresas.find(x => x.id === f.empresaId) || empresas[0]} />}
      </div>
    </form>
  );
}

// La hoja que recibe el cliente, actualizada mientras se escribe.
function Papel({ b, empresa, organismo }) {
  const html = useDeferredValue(verPresupuesto(b, empresa, undefined, disenoDe(b, organismo)));
  return <aside className="papel" aria-label="Así se imprime"><iframe title="Vista previa del presupuesto" sandbox="" srcDoc={html} tabIndex={-1} /></aside>;
}
