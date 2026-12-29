import { useMemo, useRef, useState } from 'react';
import { Mic, ScanLine } from 'lucide-react';
import { leer, useDato } from '../nucleo/almacen';
import { anotarAuto, asegurarAuto, guardarTurno } from '../nucleo/acciones';
import { lista } from '../nucleo/config';
import { sinTexto } from '../nucleo/dictado';
import { abiertaDe, historialDe, kmDe, partirAuto } from '../nucleo/proceso';
import { descripcionVehiculo, esOrganismo, formatearPatente, normalizarPatente } from '../nucleo/reglas';
import ElegirCliente from '../ui/ElegirCliente';
import { Oyendo, Partes } from '../ui/Hablar';
import { Cabecera, Campo, Patente, Pestanas, Recuperado } from '../ui/piezas';
import { avisar, escanear, hacer } from '../ui/avisos';
import { irAlError } from '../ui/errores';
import { useBorrador } from '../ui/useBorrador';
import { leerBorrador } from '../nucleo/borrador';
import { reemplazar } from '../ui/ruta';
import { useDictado } from '../ui/useDictado';

const digitos = x => String(x || '').replace(/\D/g, '');
// Con la marca sola no alcanza: hace falta el modelo.
const completo = t => { const a = partirAuto(t || ''); return !!(a.make && a.model); };

// Un auto en el taller: qué se le hizo o qué le pasa, y los datos que no pueden faltar.
// desde: una patente, h:patente para arrancar hablando, o un turno (t:id). taller: la tablet.
export default function Entra(p) {
  const [vez, setVez] = useState(0);
  return <Formulario key={vez} {...p} deCero={() => setVez(vez + 1)} />;
}

function Formulario({ desde = '', taller, deCero }) {
  const repairs = useDato('repairs'), vehicles = useDato('vehicles'), clients = useDato('clients');
  const turno = useDato('appointments').find(t => desde === `t:${t.id}`);
  const hablando = desde.startsWith('h:'), fija = normalizarPatente(turno ? turno.plate : desde.replace(/^h:/, '').replace(/^t:.*/, ''));
  const clave = `entra:${turno ? turno.id : fija}`;
  const [b] = useState(() => leerBorrador(clave));
  const [plate, setPlate] = useState(() => b?.plate ?? formatearPatente(fija));
  const [otro, setOtro] = useState(b?.otro ?? !!turno); // el auto tiene una orden abierta, pero esto es aparte
  const [texto, setTexto] = useState(b?.texto ?? null), [km, setKm] = useState(b?.km || '');
  const [elegido, setElegido] = useState(() => (b?.elegido ? clients.find(c => c.id === b.elegido) : b?.elegido)); // undefined: el del auto; null: elegir otro
  const [nuevo, setNuevo] = useState(b?.nuevo);
  const [interno, setInterno] = useState(b?.interno || ''), [dependencia, setDependencia] = useState(b?.dependencia || '');
  const [estado, setEstado] = useState(b?.estado || '');
  const [err, setErr] = useState({}), [ocupado, setOcupado] = useState(false);
  const form = useRef(null);

  const placa = normalizarPatente(plate), entera = placa.length >= 6;
  const v = entera ? vehicles.find(x => normalizarPatente(x.plate) === placa) : null;
  const enTaller = entera ? abiertaDe(placa, repairs) : null, abierta = otro ? null : enTaller;
  const antes = abierta || (entera && historialDe(v || { plate: placa }, repairs, vehicles)[0]) || null;

  // Lo que ya se sabe no se vuelve a pedir.
  const sabido = [v && descripcionVehiculo(v), antes?.vehicle, turno?.vehicle].find(completo) || '';
  const nombre = texto ?? (sabido || (v && descripcionVehiculo(v)) || antes?.vehicle || turno?.vehicle || '');
  const deAntes = [abierta, v, antes, turno].filter(Boolean), suNombre = deAntes.map(x => x.clientName).find(Boolean) || '';
  const dueno = deAntes.map(x => clients.find(c => c.id === x.clientId)).find(Boolean) || clients.find(c => suNombre && c.name === suNombre);
  const cliente = elegido === undefined ? dueno : elegido;
  const clienteNuevo = nuevo === undefined ? (!cliente && elegido === undefined && suNombre ? { name: suNombre, phone: turno?.phone || abierta?.clientPhone || '', tipo: /municip/i.test(suNombre) ? 'organismo' : 'particular' } : null) : nuevo;
  const kmPuesto = abierta && kmDe(abierta), ultimos = Number(digitos(v?.km || antes?.km)) || 0;
  const organismo = clienteNuevo ? clienteNuevo.tipo === 'organismo' : esOrganismo(cliente);

  const r = useMemo(() => abierta || { vehicle: nombre }, [abierta, nombre]);
  const d = useDictado({ r, arranca: hablando, inicial: b?.dicho ?? (turno?.motivo || ''), hechas: b?.partes });
  const terminado = useBorrador(clave, '', { plate, otro, texto, km, elegido: elegido && elegido.id, nuevo, interno, dependencia, estado, dicho: d.oyendo ? '' : d.texto, partes: d.partes }, b);
  const termino = d.partes.some(p => p.tipo === 'terminar');
  const queda = estado || (termino || abierta?.status === 'listo' ? 'listo' : 'pendiente');
  const cambio = () => setErr({});

  const guardar = async e => {
    e.preventDefault();
    const er = {};
    if (placa && !entera) er.plate = 'Faltan letras o números.';
    if (!completo(nombre)) er.auto = 'Poné la marca y el modelo.';
    if (!kmPuesto && !digitos(km)) er.km = 'Poné los kilómetros que marca el tablero.';
    if (clienteNuevo ? !clienteNuevo.name.trim() : !cliente) er.cliente = clienteNuevo ? 'Poné el nombre del cliente.' : 'Elegí un cliente o cargá uno nuevo.';
    if (d.partes.some(p => !sinTexto(p.tipo) && !p.t.trim())) er.partes = 'Hay un renglón vacío. Completalo o quitalo.';
    else if (abierta && !d.partes.length && !estado) er.partes = 'Contá qué le hiciste.';
    setErr(er);
    if (Object.keys(er).length) {
      avisar(Object.values(er)[0], 'error');
      irAlError(form.current);
      return;
    }
    setOcupado(true);
    const id = await hacer(async () => {
      const auto = !v || descripcionVehiculo(v) !== nombre.trim() ? partirAuto(nombre) : null;
      const datos = await asegurarAuto({ plate, vehiculo: v, auto, km: kmPuesto ? digitos(abierta.km) : digitos(km), cliente: clienteNuevo ? null : cliente, nuevo: clienteNuevo, interno: interno.trim() || antes?.interno, dependencia: dependencia.trim() || antes?.dependencia });
      // En la tablet, sin nada para contar, es que arranca a trabajar.
      const partes = taller && !d.partes.length && queda === 'pendiente' ? [{ tipo: 'arrancar', t: '' }] : d.partes;
      const nueva = await anotarAuto({ id: abierta?.id, datos, partes, estado: queda, mecanico: turno?.mecanico });
      if (turno) await guardarTurno({ id: turno.id, estado: 'llego', repairId: nueva });
      return nueva;
    }, taller ? 'Guardado' : '');
    if (!id) { setOcupado(false); return; }
    terminado();
    if (!taller) reemplazar('orden', id, 'guardado');
    else if (leer().repairs.find(x => x.id === id)?.status === 'entregado') reemplazar('hoy');
    else reemplazar('orden', id);
  };

  const titulo = abierta || hablando ? 'Contá qué le hiciste' : 'Entra un auto';
  if (d.oyendo) return (
    <>
      {!taller && <Cabecera titulo="Te escucho" atras={['taller']} />}
      <section className="panel entra-oye">
        <p className="entra-auto"><b>{nombre || 'Auto nuevo'}</b>{entera && <Patente p={placa} />}</p>
        <Oyendo d={d}>Contá qué le hiciste o qué le pasa: «cambié pastillas, falta purgar, necesito líquido de frenos».</Oyendo>
      </section>
    </>
  );
  return (
    <form className="entra" ref={form} onSubmit={guardar} noValidate>
      {taller ? <h1>{titulo}</h1> : <Cabecera titulo={titulo} atras={['taller']} />}
      {b && <Recuperado deCero={() => { terminado(); deCero(); }} />}
      <div className="entra-dos">
        <section className="panel formulario">
          <Campo etiqueta="¿Qué le hiciste o qué le pasa?"><textarea value={d.texto} onChange={e => { d.entender(e.target.value, ''); cambio(); }} rows={3} placeholder="Cambié pastillas, falta purgar" /></Campo>
          <button type="button" className="btn" onClick={d.hablar}><Mic />{d.texto ? 'Agregar hablando' : 'Contarlo hablando'}</button>
          {d.ayuda && <p className="alerta calma">{d.ayuda}</p>}
          {!d.texto && !abierta && <div className="opciones">{lista('frecuentes').map(x => <button type="button" key={x} onClick={() => d.entender(x, '')}>{x}</button>)}</div>}
          {d.partes.length > 0 && <div className="campo"><span className="etiqueta">Entendí esto</span><Partes d={d} tareas={abierta?.tareas} /></div>}
          {err.partes && <span className="msj-error" role="alert">{err.partes}</span>}
          <div className="campo"><span className="etiqueta">¿Cómo está el auto?</span><Pestanas etiqueta="Cómo está el auto" valor={queda} cambiar={x => { setEstado(x); cambio(); }} opciones={[{ id: 'pendiente', titulo: 'Queda acá' }, { id: 'listo', titulo: 'Está listo' }, { id: 'entregado', titulo: 'Ya se fue' }]} /></div>
        </section>

        <section className="panel formulario">
          <h2>Datos del auto</h2>
          {fija ? <Patente p={plate} grande /> : (
            <Campo etiqueta="Patente" error={err.plate}><span className="con-boton">
              <input className="patente-input" value={plate} onChange={e => { setPlate(e.target.value); setOtro(false); cambio(); }} onBlur={() => setPlate(formatearPatente(plate))} placeholder="AE 512 KD" autoComplete="off" autoCapitalize="characters" spellCheck="false" autoFocus={!turno} />
              {!taller && <button type="button" className="btn gris" onClick={() => escanear({ alPatente: p => setPlate(formatearPatente(p)) })} aria-label="Leer patente con la cámara"><ScanLine /></button>}
            </span></Campo>
          )}
          {enTaller && <div className="alerta calma"><span>{otro ? 'Se abre una orden aparte.' : 'Ya tiene una orden abierta: se suma ahí.'} <button type="button" className="enlace" style={{ minHeight: 0 }} onClick={() => setOtro(!otro)}>{otro ? 'Sumarlo a la abierta' : 'Es otro trabajo'}</button></span></div>}
          {sabido && texto === null ? <div className="elegido"><span className="medio"><b>{nombre}</b></span><button type="button" className="btn chico" onClick={() => setTexto(sabido)}>Cambiar</button></div>
            : <Campo etiqueta="¿Qué auto es?" ayuda="Marca, modelo y año si lo sabés." error={err.auto}><input value={nombre} onChange={e => { setTexto(e.target.value); cambio(); }} placeholder="Ford Ranger 2020" list="autos" autoComplete="off" /></Campo>}
          <datalist id="autos">{[...new Set(vehicles.map(x => [x.make, x.model].filter(Boolean).join(' ').trim()))].filter(Boolean).map(m => <option key={m} value={m} />)}</datalist>
          {kmPuesto ? <p className="suave">{kmPuesto}</p>
            : <Campo etiqueta="Kilómetros" error={err.km} ayuda={ultimos ? (digitos(km) && Number(digitos(km)) < ultimos ? `Fijate: la última vez tenía ${kmDe({ km: ultimos })}.` : `La última vez: ${kmDe({ km: ultimos })}.`) : ''}><input inputMode="numeric" value={km} onChange={e => { setKm(e.target.value); cambio(); }} autoComplete="off" /></Campo>}
          <div className="campo"><span className="etiqueta">Cliente</span></div>
          <ElegirCliente cliente={cliente} nuevo={clienteNuevo} setNuevo={x => { setNuevo(x); if (!x) setElegido(null); cambio(); }} elegir={c => { setElegido(c); setNuevo(null); cambio(); }} error={err.cliente} />
          {organismo && !abierta && <div className="par">
            <Campo etiqueta="N.º de interno"><input value={interno || v?.interno || ''} onChange={e => setInterno(e.target.value)} /></Campo>
            <Campo etiqueta="Dependencia"><input value={dependencia || v?.dependencia || ''} onChange={e => setDependencia(e.target.value)} /></Campo>
          </div>}
        </section>
      </div>
      <div className="guardar"><span className="suave chica">{taller ? 'Lo demás se puede cargar después' : 'El precio lo ponés cuando quieras'}</span><button className="btn primario" disabled={ocupado}>{ocupado ? 'Guardando…' : taller && !d.partes.length && queda === 'pendiente' ? 'Empezar a trabajar' : 'Guardar'}</button></div>
    </form>
  );
}
