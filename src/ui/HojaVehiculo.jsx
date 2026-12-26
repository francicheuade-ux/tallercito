import { useState } from 'react';
import { useDato } from '../nucleo/almacen';
import { guardarVehiculo } from '../nucleo/acciones';
import { descripcionVehiculo, estadoDe, fechaCorta, formatearPatente, hoyISO, normalizarPatente, plata, totalACobrar } from '../nucleo/reglas';
import { Hoja, Campo } from './piezas';
import { hacer, avisar } from './avisos';
import { ir } from './ruta';
import { intervalo, proximoService } from '../nucleo/service';
import { hallazgos, textoHallazgo, historialDe } from '../nucleo/proceso';

const kmTxt = km => { const n = Number(String(km).replace(/\D/g, '')); return n ? `${n.toLocaleString('es-AR')} km` : ''; };

export default function HojaVehiculo({ v, abierta, cerrar, alIr }) {
  return <Hoja abierta={abierta} cerrar={cerrar} titulo={v?.id || v?.sinFicha ? descripcionVehiculo(v) || 'Vehículo' : 'Nuevo vehículo'}><Cuerpo key={v?.id || 'nuevo'} v={v || {}} cerrar={cerrar} alIr={alIr} /></Hoja>;
}

// sinFicha: hay trabajos con esa patente pero nadie cargó el vehículo. alIr: qué cerrar además al pasar a otra pantalla.
// De un auto conocido importa primero qué se le hizo; los datos se cambian aparte.
function Cuerpo({ v, cerrar, alIr }) {
  const repairs = useDato('repairs'), vehicles = useDato('vehicles');
  const taller = useDato('config').tallerConfig;
  const [editar, setEditar] = useState(!v.id && !v.sinFicha);
  if (editar) return <Form v={v} cerrar={cerrar} />;
  const hechas = historialDe(v, repairs, vehicles);
  const toca = v.proximo?.fecha ? v.proximo : proximoService(v, hechas, intervalo(taller));
  const pendientes = hechas[0] ? hallazgos(hechas[0]) : [];
  const abrir = (...ruta) => { cerrar(); alIr?.(); ir(...ruta); };
  return (
    <div className="formulario">
      <p className="suave">{[formatearPatente(v.plate), v.clientName, v.km && kmTxt(v.km), v.interno && `interno ${v.interno}`, v.dependencia].filter(Boolean).join(', ')}</p>
      {(v.chasis || v.motor || v.notas) && <p className="nota-caja" style={{ overflowWrap: 'anywhere' }}>{[v.chasis && `Chasis ${v.chasis}`, v.motor && `Motor ${v.motor}`, v.notas].filter(Boolean).join('\n')}</p>}
      {toca && <div className={toca.fecha <= hoyISO() ? 'alerta' : 'alerta calma'}>{toca.que || 'Service'}: {toca.fecha <= hoyISO() ? 'le tocaba' : 'le toca'} el {fechaCorta(toca.fecha)}{toca.km ? ` o a los ${kmTxt(toca.km)}` : ''}.</div>}
      {pendientes.length > 0 && <div><h3 className="grupo-titulo">Se le encontró en la última visita</h3><p>{pendientes.map(textoHallazgo).join('. ')}</p></div>}
      <div><h3 className="grupo-titulo">Historial</h3>
        {hechas.length ? <div className="lista">{hechas.map(r => <button type="button" className="fila" key={r.id} onClick={() => abrir('orden', r.id)}><span className="medio"><span className="t">{r.description || 'Sin detalle'}</span><span className="d">{[fechaCorta(r.date), r.km && kmTxt(r.km), estadoDe(r).paso].filter(Boolean).join(', ')}</span></span><span className="fin">{plata(totalACobrar(r))}</span></button>)}</div> : <p className="suave">Todavía no tiene trabajos.</p>}</div>
      <button type="button" className="btn primario" onClick={() => abrir('orden', 'nueva', v.plate || '')} disabled={!v.plate}>Abrir orden</button>
      <button type="button" className="btn" onClick={() => setEditar(true)}>Editar datos</button>
    </div>
  );
}

function Form({ v, cerrar }) {
  const clients = useDato('clients'), vehicles = useDato('vehicles');
  const [f, setF] = useState({ plate: v.plate || '', make: v.make || '', model: v.model || '', year: v.year || '', km: v.km || '', interno: v.interno || '', dependencia: v.dependencia || '', chasis: v.chasis || '', motor: v.motor || '', notas: v.notas || '', clientId: v.clientId || '' });
  const campo = (k, extra) => <input value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} {...extra} />;
  const enviar = async e => {
    e.preventDefault();
    const p = normalizarPatente(f.plate);
    if (p && vehicles.some(x => x.id !== v.id && normalizarPatente(x.plate) === p)) { avisar('Ya hay un vehículo con esa patente', 'error'); return; }
    const c = clients.find(x => x.id === f.clientId);
    if (await hacer(() => guardarVehiculo({ ...(v.id ? { id: v.id } : {}), ...f, plate: formatearPatente(f.plate), clientName: c?.name || v.clientName || '' }), 'Vehículo guardado')) cerrar();
  };
  return (
    <form className="formulario" onSubmit={enviar}>
      <Campo etiqueta="Patente">{campo('plate', { className: 'patente-input', autoCapitalize: 'characters', autoComplete: 'off' })}</Campo>
      <div className="trio"><Campo etiqueta="Marca">{campo('make', { required: true })}</Campo><Campo etiqueta="Modelo">{campo('model')}</Campo><Campo etiqueta="Año">{campo('year', { inputMode: 'numeric' })}</Campo></div>
      <Campo etiqueta="Kilómetros">{campo('km', { inputMode: 'numeric' })}</Campo>
      <Campo etiqueta="Cliente"><select value={f.clientId} onChange={e => setF({ ...f, clientId: e.target.value })}><option value="">Sin cliente</option>{clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Campo>
      <div className="par"><Campo etiqueta="N.º de interno">{campo('interno')}</Campo><Campo etiqueta="Dependencia">{campo('dependencia')}</Campo></div>
      <div className="par"><Campo etiqueta="N.º de chasis">{campo('chasis', { autoCapitalize: 'characters', autoComplete: 'off' })}</Campo><Campo etiqueta="N.º de motor">{campo('motor', { autoCapitalize: 'characters', autoComplete: 'off' })}</Campo></div>
      <Campo etiqueta="Notas">{campo('notas')}</Campo>
      <button className="btn primario">Guardar</button>
    </form>
  );
}
