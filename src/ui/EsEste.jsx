import { useState } from 'react';
import { History, Mic, Pencil } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { abiertaDe, historialDe } from '../nucleo/proceso';
import { descripcionVehiculo, formatearPatente, normalizarPatente } from '../nucleo/reglas';
import { Campo, Patente } from './piezas';
import HojaVehiculo from './HojaVehiculo';
import Historial from './Historial';
import { ir } from './ruta';

// Recién leída la patente: confirmar que está bien y contar qué se le hizo.
// taller: en la tablet el trabajo abierto se abre directo y el historial se ve ahí mismo.
export default function EsEste({ placa, corregir, otra, alIr, taller }) {
  const repairs = useDato('repairs'), vehicles = useDato('vehicles'), precios = !!useDato('config').tallerConfig?.mecanicoPrecios;
  const [mal, setMal] = useState(false), [texto, setTexto] = useState(() => formatearPatente(placa)), [error, setError] = useState(''), [ver, setVer] = useState(false);
  const v = vehicles.find(x => normalizarPatente(x.plate) === placa), abierta = abiertaDe(placa, repairs);
  const hechas = historialDe(v || { plate: placa }, repairs, vehicles);
  const ficha = v || (hechas.length ? { sinFicha: true, plate: placa, make: hechas[0].vehicle || '', clientName: hechas[0].clientName || '' } : null);
  const seguir = (...r) => { alIr(); ir(...r); };

  if (mal) return (
    <form className="es-este formulario" onSubmit={e => { e.preventDefault(); const p = normalizarPatente(texto); if (p.length < 6) { setError('Faltan letras o números.'); return; } if (p === placa) setMal(false); else corregir(p); }}>
      <h2>Corregí la patente</h2>
      <Campo etiqueta="Patente" error={error}><input className="patente-input" value={texto} onChange={e => { setTexto(e.target.value); setError(''); }} autoFocus autoCapitalize="characters" autoComplete="off" spellCheck="false" enterKeyHint="done" /></Campo>
      <button className="btn primario grande">Usar esta patente</button>
      <button type="button" className="btn" onClick={otra}>Leerla de nuevo con la cámara</button>
    </form>
  );
  return (
    <div className="es-este">
      <h2>¿Es este auto?</h2>
      <div className="es-placa"><Patente p={placa} grande /><button type="button" className="enlace" onClick={() => setMal(true)}><Pencil />Corregir</button></div>
      <div>
        <p className="titulo">{ficha ? descripcionVehiculo(ficha).replace(/\s+/g, ' ') || 'Falta poner qué auto es' : 'Auto nuevo'}</p>
        <p className="suave">{[ficha ? ficha.clientName || 'Falta poner el cliente' : 'Nunca pasó por el taller', ficha?.interno && `interno ${ficha.interno}`].filter(Boolean).join(', ')}</p>
        {abierta && <p className="suave">Ya tiene una orden abierta: lo que cuentes se suma ahí.</p>}
      </div>
      <button type="button" className="btn primario grande" onClick={() => seguir('orden', 'nueva', `h:${placa}`)}><Mic />Sí, contar qué le hice</button>
      {taller && abierta ? <button type="button" className="btn" onClick={() => seguir('orden', abierta.id)}>Sí, abrir el trabajo</button>
        : <button type="button" className="btn" onClick={() => seguir('orden', 'nueva', placa)}>{taller ? 'Sí, empezar a trabajar' : 'Sí, prefiero escribirlo'}</button>}
      {!taller && abierta && <button type="button" className="btn" onClick={() => seguir('orden', abierta.id)}>Ver la orden abierta</button>}
      {hechas.length > 0 && <button type="button" className="btn" aria-expanded={taller ? ver : undefined} onClick={() => setVer(!ver)}><History />{taller && ver ? 'Ocultar historial' : `Ver historial (${hechas.length})`}</button>}
      {taller ? ver && <Historial hechas={hechas} precios={precios} /> : <HojaVehiculo v={ficha} abierta={ver} cerrar={() => setVer(false)} alIr={alIr} />}
    </div>
  );
}
