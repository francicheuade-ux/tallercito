import { useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, MessageCircle, Plus, Trash2, BellRing, Car } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { guardarTurno, borrar, guardarTaller, guardarVehiculo, marcarAvisados } from '../nucleo/acciones';
import { buscar, num, descripcionVehiculo, fechaCorta, fechaLarga, formatearPatente, hoyISO, mensajeWhatsApp, normalizarPatente, telefonoWhatsApp, aFecha } from '../nucleo/reglas';
import { diaCorto, lunesDe, sumarDias } from '../nucleo/proceso';
import { dias, mensaje } from '../nucleo/config';
import { intervalo, mensajeServices, paraLlamar, porCliente } from '../nucleo/service';
import { Boton, Cabecera, Campo, Estado, Hoja, Patente, Pestanas, Vacio } from '../ui/piezas';
import { hacer, avisar } from '../ui/avisos';
import { ir, reemplazar, useCompu } from '../ui/ruta';
import { useMecanicos } from '../ui/PanelesOrden';

const orden = (a, b) => (a.hora || '99').localeCompare(b.hora || '99');

export default function Agenda({ vista }) {
  const turnos = useDato('appointments'), vehicles = useDato('vehicles');
  const [dia, setDia] = useState(hoyISO());
  const [turno, setTurno] = useState(vista === 'nuevo' ? {} : null);
  const compu = useCompu();
  const llamar = paraLlamar({ vehicles, repairs: useDato('repairs'), taller: useDato('config').tallerConfig });
  const lunes = lunesDe(dia), semana = [0, 1, 2, 3, 4, 5].map(n => sumarDias(lunes, n));
  if (aFecha(dia).getDay() === 0) semana.push(dia);
  const del = d => turnos.filter(t => t.fecha === d).sort(orden);
  const actual = vista === 'llamar' ? 'llamar' : 'turnos';
  return (
    <>
      <Cabecera titulo="Agenda"><button className="btn primario" onClick={() => setTurno({ fecha: dia < hoyISO() ? hoyISO() : dia })}><Plus />Turno</button></Cabecera>
      <Pestanas etiqueta="Ver" valor={actual} cambiar={v => reemplazar('agenda', v === 'turnos' ? '' : v)} opciones={[{ id: 'turnos', titulo: 'Turnos' }, { id: 'llamar', titulo: 'Les toca service', cuenta: llamar.length }]} />
      {actual === 'llamar' ? <Llamar lista={llamar} darTurno={v => setTurno({ plate: v.plate, vehicle: descripcionVehiculo(v), clientId: v.clientId || '', clientName: v.clientName || '', motivo: v.proximo.que || 'Service', vehicleId: v.id })} /> : (
        <>
          <div className="selector-mes">
            <button className="icono-btn" onClick={() => setDia(sumarDias(dia, -7))} aria-label="Semana anterior"><ChevronLeft /></button>
            <strong>{fechaCorta(semana[0])} al {fechaCorta(semana[5])}</strong>
            <button className="icono-btn" onClick={() => setDia(sumarDias(dia, 7))} aria-label="Semana siguiente"><ChevronRight /></button>
            {!semana.includes(hoyISO()) && <button className="btn chico" onClick={() => setDia(hoyISO())}>Hoy</button>}
          </div>
          {compu ? (
            <div className="semana">{semana.map(d => (
              <section key={d} className={d === hoyISO() ? 'hoy' : ''}>
                <h2>{diaCorto(d)} <b>{aFecha(d).getDate()}</b></h2>
                {del(d).map(t => <button key={t.id} className={`turno ${t.estado}`} onClick={() => setTurno(t)}><b>{t.hora || 'Sin hora'}</b><span>{t.vehicle || formatearPatente(t.plate) || 'Auto'}</span><small>{t.motivo}</small><small>{[t.clientName, t.mecanico].filter(Boolean).join(', ')}</small></button>)}
                <button className="mas-turno" onClick={() => setTurno({ fecha: d })} aria-label={`Dar turno el ${fechaLarga(d)}`}><Plus /></button>
              </section>))}</div>
          ) : (
            <>
              <div className="dias" role="group" aria-label="Día">{semana.map(d => <button key={d} aria-pressed={d === dia} onClick={() => setDia(d)}><span>{diaCorto(d)}</span><b>{aFecha(d).getDate()}</b><i data-n={del(d).length || undefined} /></button>)}</div>
              <h2 className="grupo-titulo">{fechaLarga(dia)}</h2>
              {del(dia).length ? <div className="lista">{del(dia).map(t => (
                <button className="fila" key={t.id} onClick={() => setTurno(t)}><span className="hora">{t.hora || '—'}</span><span className="medio"><span className="t">{t.vehicle || 'Auto'}</span><span className="d">{[t.motivo, t.clientName].filter(Boolean).join('. ')}</span>{t.estado !== 'agendado' && <Estado tipo={t.estado === 'llego' ? 'pago' : 'debe'}>{t.estado === 'llego' ? 'Ya entró' : 'No vino'}</Estado>}</span><span className="fin"><Patente p={t.plate} /></span></button>))}</div>
                : <Vacio icono={CalendarDays} titulo="Sin turnos este día"><button className="btn" onClick={() => setTurno({ fecha: dia })}>Dar un turno</button></Vacio>}
            </>
          )}
        </>
      )}
      <Hoja abierta={!!turno} cerrar={() => setTurno(null)} titulo={turno?.id ? 'Turno' : 'Nuevo turno'}>{turno && <FormTurno t={turno} cerrar={() => setTurno(null)} />}</Hoja>
    </>
  );
}

function Llamar({ lista, darTurno }) {
  const clients = useDato('clients');
  return (
    <div className="pila">
      {!lista.length ? <Vacio icono={BellRing} titulo="Nadie para llamar por ahora">Se calcula solo con los services que hiciste: fecha y kilómetros. Aparece acá {dias('service')} días antes.</Vacio> : porCliente(lista).map(autos => {
        const tel = clients.find(c => c.id === autos[0].clientId)?.phone, puede = telefonoWhatsApp(tel);
        return (
          <section className="panel" key={autos[0].id}>
            <div className="titulo-panel"><h2>{autos[0].clientName || 'Sin cliente'}</h2></div>
            <div className="lista">{autos.map(v => (
              <div className="fila llamar" key={v.id}><span className="medio"><span className="t">{descripcionVehiculo(v)} <Patente p={v.plate} /></span><span className="d">{[v.proximo.que, v.interno && `interno ${v.interno}`, v.proximo.motivo || `${v.proximo.fecha < hoyISO() ? 'le tocaba' : 'le toca'} el ${fechaCorta(v.proximo.fecha)}`].filter(Boolean).join(', ')}</span></span>
                <button className="btn chico" onClick={() => darTurno(v)}>Dar turno</button></div>))}</div>
            <div className="botones pie-panel">
              {puede ? <a className="btn chico primario" href={mensajeWhatsApp(tel, mensajeServices(autos))} target="_blank" rel="noreferrer"><MessageCircle />Avisar por WhatsApp</a> : <span className="suave chica">No tiene teléfono cargado.</span>}
              <Boton className="btn chico" alTocar={() => marcarAvisados(autos.map(v => v.id))} exito="Anotado. No aparece por tres meses">Ya le avisé</Boton>
            </div>
          </section>);
      })}
      <CadaCuanto />
    </div>
  );
}

function CadaCuanto() {
  const t = useDato('config').tallerConfig || {}, cada = intervalo(t);
  const [f, setF] = useState(null);
  if (!f) return <p className="suave chica">El service se calcula cada {cada.km.toLocaleString('es-AR')} km o {cada.meses === 12 ? '1 año' : cada.meses === 1 ? '1 mes' : `${cada.meses} meses`}, lo que llegue primero. <button className="enlace" onClick={() => setF({ km: String(cada.km), meses: String(cada.meses) })}>Cambiar</button></p>;
  const enviar = async e => {
    e.preventDefault();
    if (num(f.km) < 1000 || num(f.meses) < 1) { avisar('Poné al menos 1.000 km y 1 mes', 'error'); return; }
    if (await hacer(() => guardarTaller({ ...t, service: { km: num(f.km), meses: Math.round(num(f.meses)) } }), 'Guardado')) setF(null);
  };
  return <form className="panel formulario" onSubmit={enviar}><div className="par"><Campo etiqueta="Cada cuántos kilómetros"><input inputMode="numeric" value={f.km} onChange={e => setF({ ...f, km: e.target.value })} /></Campo><Campo etiqueta="Cada cuántos meses"><input inputMode="numeric" value={f.meses} onChange={e => setF({ ...f, meses: e.target.value })} /></Campo></div><button className="btn primario">Guardar</button></form>;
}

function FormTurno({ t, cerrar }) {
  const vehicles = useDato('vehicles'), clients = useDato('clients'), turnos = useDato('appointments');
  const mecanicos = useMecanicos();
  const [f, setF] = useState({ fecha: t.fecha || hoyISO(), hora: t.hora ?? '09:00', plate: t.plate || '', vehicle: t.vehicle || '', clientId: t.clientId || '', clientName: t.clientName || '', phone: t.phone || clients.find(c => c.id === t.clientId)?.phone || '', motivo: t.motivo || '', mecanico: t.mecanico || '' });
  const [q, setQ] = useState('');
  const pon = k => e => setF({ ...f, [k]: e.target.value });
  const autos = q.trim() ? vehicles.filter(v => buscar(q, v.plate, descripcionVehiculo(v), v.clientName, v.interno)).slice(0, 5) : [];
  const elegir = v => { const c = clients.find(x => x.id === v.clientId); setF({ ...f, plate: v.plate || '', vehicle: descripcionVehiculo(v), clientId: v.clientId || '', clientName: c?.name || v.clientName || '', phone: c?.phone || '' }); setQ(''); };
  const mismos = turnos.filter(x => x.id !== t.id && x.fecha === f.fecha && x.hora === f.hora && x.estado === 'agendado').length;
  const datos = extra => ({ ...(t.id ? { id: t.id } : {}), ...f, plate: formatearPatente(f.plate), estado: t.estado || 'agendado', ...extra });
  const enviar = async e => {
    e.preventDefault();
    if (!f.vehicle.trim() && !normalizarPatente(f.plate) && !f.clientName.trim()) { avisar('Poné de quién es el turno o qué auto', 'error'); return; }
    const r = await hacer(async () => {
      await guardarTurno(datos());
      if (t.vehicleId) await guardarVehiculo({ id: t.vehicleId, proximo: null, avisado: hoyISO() });
    }, 'Turno guardado');
    if (r) cerrar();
  };
  const aviso = mensaje('turno', { nombre: f.clientName.trim().split(/\s+/)[0], fecha: `${fechaLarga(f.fecha).toLowerCase()}${f.hora ? ` a las ${f.hora}` : ''}`, auto: f.vehicle || 'auto' });
  return (
    <form className="formulario" onSubmit={enviar}>
      {t.id && t.estado === 'agendado' && <button type="button" className="btn primario" onClick={() => { cerrar(); ir('orden', 'nueva', `t:${t.id}`); }}><Car />Llegó, abrir orden</button>}
      {t.repairId && <button type="button" className="btn" onClick={() => { cerrar(); ir('orden', t.repairId); }}>Ver la orden</button>}
      <div className="par"><Campo etiqueta="Día"><input type="date" value={f.fecha} onChange={pon('fecha')} required /></Campo><Campo etiqueta="Hora" ayuda={mismos > 0 ? `Ya hay ${mismos === 1 ? 'otro turno' : `${mismos} turnos`} a esa hora` : ''}><input type="time" step="900" value={f.hora} onChange={pon('hora')} /></Campo></div>
      {!f.vehicle && !f.plate && <div className="campo"><input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar auto o cliente conocido" aria-label="Buscar auto o cliente conocido" autoComplete="off" />
        {autos.length > 0 && <div className="sugerencias">{autos.map(v => <button type="button" className="fila" key={v.id} onClick={() => elegir(v)}><span className="medio"><span className="t">{descripcionVehiculo(v)}</span><span className="d">{v.clientName}</span></span><Patente p={v.plate} /></button>)}</div>}</div>}
      <div className="par"><Campo etiqueta="Vehículo"><input value={f.vehicle} onChange={pon('vehicle')} /></Campo><Campo etiqueta="Patente"><input value={f.plate} onChange={pon('plate')} autoCapitalize="characters" autoComplete="off" /></Campo></div>
      <div className="par"><Campo etiqueta="Cliente"><input value={f.clientName} onChange={e => setF({ ...f, clientName: e.target.value, clientId: '' })} /></Campo><Campo etiqueta="Teléfono"><input type="tel" value={f.phone} onChange={pon('phone')} /></Campo></div>
      <Campo etiqueta="¿Para qué viene?"><input value={f.motivo} onChange={pon('motivo')} /></Campo>
      {mecanicos.length > 0 && <Campo etiqueta="Mecánico"><select value={f.mecanico} onChange={pon('mecanico')}><option value="">Sin asignar</option>{mecanicos.map(m => <option key={m}>{m}</option>)}</select></Campo>}
      <button className={`btn ${t.id && t.estado === 'agendado' ? '' : 'primario'}`}>Guardar turno</button>
      {t.id && telefonoWhatsApp(f.phone) && <a className="btn" href={mensajeWhatsApp(f.phone, aviso)} target="_blank" rel="noreferrer"><MessageCircle />Confirmar por WhatsApp</a>}
      {t.id && <div className="botones" style={{ justifyContent: 'center' }}>
        {t.estado === 'agendado' && <Boton className="enlace" alTocar={() => guardarTurno(datos({ estado: 'falto' }))} exito="Anotado: no vino" luego={cerrar}>No vino</Boton>}
        <Boton className="enlace rojo" alTocar={() => borrar('appointments', t.id)} exito="Turno borrado" luego={cerrar}><Trash2 />Borrar</Boton></div>}
    </form>
  );
}
