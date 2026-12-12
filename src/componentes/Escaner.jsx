import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDatos } from '../datos';
import { Icono, Patente, Contador, ir, useAviso } from './base';
import { lectorDeCodigos, leerPatente, patentesEn, soltarLectorDeTexto } from '../lectores';
import { formatearPatente, normalizarPatente, descripcionVehiculo, plata } from '../util';

const DESTINOS = [
  { id: 'trabajo', titulo: 'A un trabajo' },
  { id: 'entrada', titulo: 'Entró mercadería' },
  { id: 'consulta', titulo: 'Consultar' },
];

// Pitido corto para confirmar cada lectura sin mirar la pantalla.
let audio;
const pitar = () => {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = 1650; g.gain.value = 0.08;
    o.connect(g); g.connect(audio.destination);
    o.start(); o.stop(audio.currentTime + 0.07);
  } catch { /* sin sonido */ }
  navigator.vibrate?.(40);
};

export default function Escaner({ abierto, alCerrar }) {
  const d = useDatos();
  const avisar = useAviso();
  const video = useRef(null);
  const stream = useRef(null);
  const ultimo = useRef({ codigo: '', t: 0 });
  const [modo, setModo] = useState('repuesto');
  const [dest, setDest] = useState('trabajo');
  const [leidos, setLeidos] = useState([]);
  const [error, setError] = useState('');
  const [linterna, setLinterna] = useState(null); // null: no hay
  const [destello, setDestello] = useState(0);
  const [manual, setManual] = useState('');
  const [elegirTrabajo, setElegirTrabajo] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [patente, setPatente] = useState({ leyendo: false, encontrada: '', texto: '' });

  const abiertos = useMemo(() => d.repairs.filter(r => r.status !== 'entregado')
    .sort((a, b) => (a.status === 'en_proceso' ? -1 : 0) - (b.status === 'en_proceso' ? -1 : 0) || (b.date?.seconds || 0) - (a.date?.seconds || 0)), [d.repairs]);
  const [trabajoId, setTrabajoId] = useState('');
  const trabajo = d.repairs.find(r => r.id === trabajoId) || abiertos[0];

  // Cámara: se prende al abrir y se apaga al cerrar.
  useEffect(() => {
    if (!abierto) return;
    let cancelado = false;
    navigator.mediaDevices?.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })
      .then(s => {
        if (cancelado) { s.getTracks().forEach(t => t.stop()); return; }
        stream.current = s;
        if (video.current) { video.current.srcObject = s; video.current.play().catch(() => {}); }
        const pista = s.getVideoTracks()[0];
        const cap = pista.getCapabilities?.() || {};
        setLinterna(cap.torch ? false : null);
      })
      .catch(() => setError('No pudimos usar la cámara. Revisá que el navegador tenga permiso, o escribí el código abajo.'));
    return () => {
      cancelado = true;
      stream.current?.getTracks().forEach(t => t.stop());
      stream.current = null;
      soltarLectorDeTexto();
    };
  }, [abierto]);

  const prenderLinterna = async () => {
    const pista = stream.current?.getVideoTracks()[0];
    if (!pista) return;
    try { await pista.applyConstraints({ advanced: [{ torch: !linterna }] }); setLinterna(!linterna); } catch { setLinterna(null); }
  };

  const sumar = useCallback(codigo => {
    const limpio = String(codigo).trim();
    if (!limpio) return;
    const prod = d.inventory.find(p => [p.barcode, p.sku, p.id].some(x => x && String(x).trim() === limpio));
    pitar();
    setDestello(n => n + 1);
    setLeidos(ls => {
      const i = ls.findIndex(l => l.codigo === limpio);
      if (i >= 0) return ls.map((l, j) => (j === i ? { ...l, qty: l.qty + 1 } : l));
      return [{ codigo: limpio, prod, qty: 1, nombre: '', precio: '' }, ...ls];
    });
  }, [d.inventory]);

  // Lectura continua de códigos: no hace falta tocar nada entre uno y otro.
  useEffect(() => {
    if (!abierto || modo !== 'repuesto') return;
    let vivo = true, ocupado = false;
    const t = setInterval(async () => {
      const v = video.current;
      if (!vivo || ocupado || !v || v.readyState < 2) return;
      ocupado = true;
      try {
        const lector = await lectorDeCodigos();
        const codigos = await lector.detect(v);
        const ahora = Date.now();
        for (const c of codigos) {
          // El mismo código pegado al anterior se ignora 1,5 s, para no contar dos veces el mismo repuesto.
          if (c.rawValue === ultimo.current.codigo && ahora - ultimo.current.t < 1500) { ultimo.current.t = ahora; continue; }
          ultimo.current = { codigo: c.rawValue, t: ahora };
          sumar(c.rawValue);
        }
      } catch { /* cuadro sin código */ }
      ocupado = false;
    }, 180);
    return () => { vivo = false; clearInterval(t); };
  }, [abierto, modo, sumar]);

  // Lectura de patentes: prueba cada poco hasta encontrar una.
  useEffect(() => {
    if (!abierto || modo !== 'patente' || patente.encontrada) return;
    let vivo = true;
    const vuelta = async () => {
      while (vivo) {
        const v = video.current;
        if (v && v.readyState >= 2) {
          setPatente(p => ({ ...p, leyendo: true }));
          try {
            const halladas = await leerPatente(v);
            if (!vivo) return;
            const conocida = halladas.find(h => d.vehicles.some(x => normalizarPatente(x.plate) === h));
            const p = conocida || halladas[0];
            if (p) { pitar(); setPatente({ leyendo: false, encontrada: p, texto: '' }); return; }
          } catch { /* sigue intentando */ }
        }
        await new Promise(r => setTimeout(r, 700));
      }
    };
    vuelta();
    return () => { vivo = false; };
  }, [abierto, modo, patente.encontrada, d.vehicles]);

  const cerrar = () => {
    setLeidos([]); setManual(''); setElegirTrabajo(false); setError('');
    setPatente({ leyendo: false, encontrada: '', texto: '' });
    alCerrar();
  };

  const cambiarQty = (i, q) => setLeidos(ls => (q < 1 ? ls.filter((_, j) => j !== i) : ls.map((l, j) => (j === i ? { ...l, qty: q } : l))));
  const cambiarNuevo = (i, cambios) => setLeidos(ls => ls.map((l, j) => (j === i ? { ...l, ...cambios, falta: false } : l)));

  const confirmar = async () => {
    const sinNombre = leidos.some(l => !l.prod && !l.nombre.trim());
    if (sinNombre && dest !== 'consulta') {
      setLeidos(ls => ls.map(l => (!l.prod && !l.nombre.trim() ? { ...l, falta: true } : l)));
      return;
    }
    if (dest === 'consulta') { cerrar(); return; }
    if (dest === 'trabajo' && !trabajo) { avisar('No hay trabajos abiertos. Abrí una orden primero.', 'error'); return; }
    setGuardando(true);
    try {
      // Códigos nuevos: se dan de alta con lo mínimo.
      const items = [];
      for (const l of leidos) {
        if (l.prod) { items.push({ ...l, id: l.prod.id, name: l.prod.name, precio: l.prod.salePrice || l.prod.cost || 0 }); continue; }
        const precio = Number(String(l.precio).replace(/\./g, '').replace(',', '.')) || 0;
        const id = await d.guardarProducto({ name: l.nombre.trim(), barcode: l.codigo, sku: l.codigo, salePrice: precio, cost: 0, minStock: 1, quantity: dest === 'entrada' ? l.qty : 0 });
        items.push({ ...l, id, name: l.nombre.trim(), precio, nuevo: true });
      }
      const unidades = items.reduce((s, x) => s + x.qty, 0);
      if (dest === 'entrada') {
        await d.ajustarVarios(items.filter(x => !x.nuevo).map(x => ({ id: x.id, delta: x.qty })), 'Entró mercadería (escáner)');
        avisar(`Sumaste ${unidades} ${unidades === 1 ? 'unidad' : 'unidades'} al stock`);
        cerrar();
      } else {
        const partes = [...(trabajo.partsUsed || [])];
        items.forEach(x => {
          const i = partes.findIndex(p => p.id === x.id);
          if (i >= 0) partes[i] = { ...partes[i], qty: (Number(partes[i].qty) || 0) + x.qty };
          else partes.push({ id: x.id, name: x.name, qty: x.qty, cost: x.precio });
        });
        await d.actualizarTrabajo(trabajo.id, { partsUsed: partes });
        avisar(`Cargaste ${unidades} ${unidades === 1 ? 'repuesto' : 'repuestos'} a ${formatearPatente(trabajo.plate) || 'la orden'}`);
        cerrar();
        ir('trabajo', trabajo.id);
      }
    } catch (e) {
      console.error(e);
      avisar('No se pudo guardar. Revisá la conexión y probá de nuevo.', 'error');
    }
    setGuardando(false);
  };

  // Qué hacer con una patente leída o escrita.
  const placa = patente.encontrada;
  const vehiculo = placa ? d.vehicles.find(v => normalizarPatente(v.plate) === placa) : null;
  const ordenAbierta = placa ? d.repairs.find(r => normalizarPatente(r.plate) === placa && r.status !== 'entregado') : null;
  const usarTextoPatente = () => {
    const halladas = patentesEn(patente.texto);
    const p = halladas[0] || normalizarPatente(patente.texto);
    if (p.length >= 6) setPatente({ leyendo: false, encontrada: p, texto: '' });
  };

  const unidades = leidos.reduce((s, l) => s + l.qty, 0);
  const textoBoton = dest === 'trabajo' ? `Cargar a ${trabajo ? formatearPatente(trabajo.plate) || `la orden ${trabajo.orderNumber}` : 'la orden'}` : dest === 'entrada' ? 'Sumar al stock' : 'Listo';

  return (
    <div className={`escaner ${abierto ? 'abierto' : ''}`} role="dialog" aria-modal="true" aria-label="Escáner" aria-hidden={!abierto}>
      <div className="esc-arriba">
        <button className="cerrar" onClick={cerrar} aria-label="Cerrar escáner"><Icono n="cerrar" /></button>
        <div className="segmento" role="group" aria-label="Qué escaneás">
          <button aria-pressed={modo === 'repuesto'} onClick={() => setModo('repuesto')}>Repuestos</button>
          <button aria-pressed={modo === 'patente'} onClick={() => setModo('patente')}>Patente</button>
        </div>
      </div>

      {modo === 'repuesto' && (
        <div>
          <div className="destinos" role="group" aria-label="Qué hacer con lo escaneado">
            {DESTINOS.map(x => <button key={x.id} className="chip" aria-pressed={dest === x.id} onClick={() => setDest(x.id)}>{x.titulo}</button>)}
          </div>
          {dest === 'trabajo' && (
            <div className="para">
              <Icono n="auto" chico />
              <span>{trabajo ? <>Va a <strong>{formatearPatente(trabajo.plate) || trabajo.orderNumber}, {trabajo.vehicle}</strong></> : 'No hay trabajos abiertos'}</span>
              {abiertos.length > 1 && <button onClick={() => setElegirTrabajo(v => !v)}>{elegirTrabajo ? 'Listo' : 'Cambiar'}</button>}
            </div>
          )}
          {elegirTrabajo && (
            <div className="destinos" style={{ flexWrap: 'wrap' }}>
              {abiertos.map(r => <button key={r.id} className="chip" aria-pressed={trabajo?.id === r.id} onClick={() => { setTrabajoId(r.id); setElegirTrabajo(false); }}>{formatearPatente(r.plate) || r.orderNumber} {r.vehicle}</button>)}
            </div>
          )}
        </div>
      )}

      <div className="visor">
        <video ref={video} playsInline muted autoPlay />
        {linterna !== null && <button className="linterna" onClick={prenderLinterna} aria-label={linterna ? 'Apagar linterna' : 'Prender linterna'} aria-pressed={linterna}><Icono n="linterna" chico /></button>}
        <div className={`marco ${modo === 'patente' ? 'patente-modo' : ''}`}><i /><i /><i /><i />{modo === 'repuesto' && <span className="laser" />}</div>
        <div className="ayuda">{error || (modo === 'repuesto' ? 'Apuntá al código. Sigue leyendo solo, uno tras otro.' : patente.leyendo ? 'Leyendo la patente…' : 'Apuntá a la patente, bien de frente.')}</div>
        <div key={destello} className={`destello ${destello ? 'si' : ''}`} />
      </div>

      {modo === 'repuesto' ? (
        <div className="bandeja">
          <h3>Escaneados <span>{unidades ? `${unidades} ${unidades === 1 ? 'unidad' : 'unidades'}` : ''}</span></h3>
          <form className="manual" onSubmit={e => { e.preventDefault(); sumar(manual); setManual(''); }}>
            <input value={manual} onChange={e => setManual(e.target.value)} placeholder="O escribí el código" aria-label="Código del repuesto" inputMode="text" />
            <button className="btn tenue chico" type="submit" disabled={!manual.trim()}>Agregar</button>
          </form>
          <div className="leidos">
            {!leidos.length && <p className="vacia">Lo que leas se va sumando acá. El mismo código dos veces suma cantidad.</p>}
            {leidos.map((l, i) => l.prod ? (
              <div className="leido" key={l.codigo}>
                <button className="cuerpo" style={{ textAlign: 'left' }} onClick={() => { if (dest === 'consulta') { cerrar(); ir('producto', l.prod.id); } }}>
                  <div className="titulo">{l.prod.name}</div>
                  <div className="detalle">{[l.prod.location && `En ${l.prod.location}`, `quedan ${l.prod.quantity ?? 0}`, (l.prod.salePrice || l.prod.cost) ? plata(l.prod.salePrice || l.prod.cost) : ''].filter(Boolean).join(', ')}</div>
                </button>
                {dest !== 'consulta' && <Contador valor={l.qty} cambiar={q => cambiarQty(i, q)} min={0} etiqueta={l.prod.name} />}
              </div>
            ) : (
              <div className="leido nuevo-codigo" key={l.codigo}>
                <div className="titulo">Código nuevo, no está en tu stock</div>
                <div className="detalle">{l.codigo}. {dest === 'consulta' ? 'Cambiá a otra opción para darlo de alta.' : 'Poné nombre y precio, el resto lo completás después.'}</div>
                {dest !== 'consulta' && (
                  <div className="campos">
                    <label className={`campo ${l.falta ? 'error' : ''}`}>Nombre<input value={l.nombre} onChange={e => cambiarNuevo(i, { nombre: e.target.value })} placeholder="Ej.: Correa poly-V" />{l.falta && <span className="msj-error">Falta el nombre</span>}</label>
                    <label className="campo">Precio<input inputMode="decimal" value={l.precio} onChange={e => cambiarNuevo(i, { precio: e.target.value })} placeholder="$" /></label>
                  </div>
                )}
              </div>
            ))}
          </div>
          <button className="btn principal" disabled={!leidos.length || guardando} onClick={confirmar} style={{ opacity: leidos.length ? 1 : 0.5 }}>{guardando ? 'Guardando…' : textoBoton}</button>
        </div>
      ) : (
        <div className="bandeja">
          {placa ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 10 }}>
                <Patente p={formatearPatente(placa)} grande />
                <button className="btn tenue chico" onClick={() => setPatente({ leyendo: false, encontrada: '', texto: '' })}>Leer otra</button>
              </div>
              <p className="nota" style={{ marginBottom: 10 }}>{vehiculo ? `${(descripcionVehiculo(vehiculo) || 'Vehículo').replace(/\s+/g, ' ')}${vehiculo.interno ? `, interno ${vehiculo.interno}` : ''}. ${vehiculo.clientName ? `Es de ${vehiculo.clientName}.` : 'Sin cliente asignado.'}` : 'No está cargada en el taller.'}</p>
              <div className="botonera">
                {ordenAbierta && <button className="btn principal" onClick={() => { cerrar(); ir('trabajo', ordenAbierta.id); }}>Ver su orden abierta</button>}
                <button className={`btn ${ordenAbierta ? 'secundario' : 'principal'}`} onClick={() => { cerrar(); ir('trabajo', 'nuevo', placa); }}>Abrir orden nueva</button>
                {vehiculo?.clientId && <button className="btn secundario" onClick={() => { cerrar(); ir('cliente', vehiculo.clientId); }}>Ver historial</button>}
              </div>
            </>
          ) : (
            <form className="manual" onSubmit={e => { e.preventDefault(); usarTextoPatente(); }}>
              <input className="patente-input" value={patente.texto} onChange={e => setPatente(p => ({ ...p, texto: e.target.value }))} placeholder="O escribila: AE 512 KD" aria-label="Patente" />
              <button className="btn tenue chico" type="submit" disabled={normalizarPatente(patente.texto).length < 6}>Buscar</button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
