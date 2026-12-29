import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { X, Zap, ZapOff, Keyboard, SwitchCamera, PackagePlus, ClipboardCheck, Warehouse } from 'lucide-react';
import { useDato, leer } from '../nucleo/almacen';
import { lugarDeCodigo, lugaresDe, esCodigoLugar, nombreLugar } from '../nucleo/lugares';
import { guardarProducto, ajustarVarios, actualizarOrden, moverALugar } from '../nucleo/acciones';
import { prenderCamara } from '../nucleo/camara';
import { prepararCodigos, leerCodigo, prepararPatentes, soltarLectores, leerPatente, leerFoto, parecidas } from '../nucleo/lectores';
import { formatearPatente, normalizarPatente, plata, num, aFecha, codigoDe, esPagina } from '../nucleo/reglas';
import { Patente, Contador, Campo, Plata } from './piezas';
import EsEste from './EsEste';
import { avisar, hacer } from './avisos';
import { ir } from './ruta';

// Pitido corto y vibración: confirman cada lectura sin mirar la pantalla.
let audio;
const pitar = () => {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = 1760; g.gain.value = 0.07;
    o.connect(g); g.connect(audio.destination);
    o.start(); o.stop(audio.currentTime + 0.06);
  } catch { /* sin sonido */ }
  navigator.vibrate?.(35);
};

const unidadesTxt = n => `${n} ${n === 1 ? 'repuesto' : 'repuestos'}`;
const espera = ms => new Promise(r => setTimeout(r, ms));
const pareceP = t => /^([A-Z]{2}\d{3}[A-Z]{2}|[A-Z]{3}\d{3}|[A-Z]\d{3}[A-Z]{3})$/.test(normalizarPatente(t));

// contexto: { trabajoId } carga a esa orden; { alCodigo } o { alPatente } devuelven una sola lectura.
// { alLugar } devuelve el nombre de un estante; { lugar } guarda en ese estante todo lo que se escanee.
export default function Escaner({ cerrar, contexto }) {
  const repairs = useDato('repairs'), vehicles = useDato('vehicles'), inventory = useDato('inventory'), config = useDato('config');
  const dialogo = useRef(null);
  const video = useRef(null);
  const cam = useRef(null);
  const previo = useRef({ texto: '', t: 0, debil: '' });
  const rechazadas = useRef(new Set());

  const [paso, setPaso] = useState('escanear'); // escanear | destino
  const [camara, setCamara] = useState({ estado: 'cargando', linterna: false, zoom: null, otras: false });
  const [linterna, setLinterna] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [leidos, setLeidos] = useState([]);
  const [ultimo, setUltimo] = useState(null);
  const [marca, setMarca] = useState(null); // contorno sobre lo que se está viendo
  const [lista, setLista] = useState(false);
  const [escribir, setEscribir] = useState(false);
  const [manual, setManual] = useState('');
  const [destino, setDestino] = useState(''), [lugar, setLugar] = useState(contexto?.lugar || '');
  const [guardando, setGuardando] = useState(false);
  const [placa, setPlaca] = useState('');
  const [sugeridas, setSugeridas] = useState([]);
  const [dificil, setDificil] = useState(false);
  const [mirando, setMirando] = useState(false); // leyendo una foto
  const [pagina, setPagina] = useState(false); // vio un QR que solo lleva a una web
  const [lente, setLente] = useState('');

  // Reconoce solo qué hay adelante. Si ya hay repuestos leídos, deja de buscar patentes.
  const buscaCodigo = !contexto?.alPatente;
  const buscaPatente = !contexto?.alCodigo && !contexto?.trabajoId && !contexto?.alLugar && !contexto?.lugar && !leidos.length;
  const activo = paso === 'escanear' && !placa && !mirando && camara.estado === 'ok';

  const abiertos = useMemo(() => repairs.filter(r => r.status !== 'entregado')
    .sort((a, b) => (b.status === 'en_proceso') - (a.status === 'en_proceso') || aFecha(b.date) - aFecha(a.date)), [repairs]);
  const conocidas = useMemo(() => [...new Set([...vehicles, ...repairs].map(x => normalizarPatente(x.plate)).filter(p => p.length >= 6))], [vehicles, repairs]);

  useEffect(() => {
    const el = dialogo.current;
    if (!el.open) el.showModal();
    return () => el.close();
  }, []);

  // ── Cámara: se prende al abrir y se apaga al cerrar ──
  useEffect(() => {
    let vivo = true;
    const prender = () => prenderCamara(video.current, lente)
      .then(async c => {
        if (!vivo) { c.apagar(); return; }
        cam.current = c;
        // Con acercamiento se escanea desde más lejos, donde la cámara sí puede enfocar.
        let z = 1;
        if (c.zoom?.max >= 2) z = await c.ponerZoom(1.7).then(() => 1.7, () => 1);
        if (vivo) { setZoom(z); setLinterna(false); setCamara({ estado: 'ok', linterna: c.linterna, zoom: c.zoom, otras: c.otras }); }
      })
      .catch(e => { if (vivo) setCamara({ estado: e.name === 'NotAllowedError' ? 'permiso' : 'error', linterna: false, zoom: null, otras: false }); });
    prender();
    // Al volver de otra app, el teléfono suele dejar la cámara congelada.
    const volver = () => { if (!document.hidden && cam.current?.pista.readyState === 'ended') prender(); else if (!document.hidden) video.current?.play().catch(() => {}); };
    document.addEventListener('visibilitychange', volver);
    return () => { vivo = false; document.removeEventListener('visibilitychange', volver); cam.current?.apagar(); cam.current = null; };
  }, [lente]);
  useEffect(() => () => soltarLectores(), []);

  const cambiarLinterna = async () => {
    try { await cam.current?.ponerLinterna(!linterna); setLinterna(!linterna); } catch { /* no hay */ }
  };
  const cambiarZoom = async () => {
    const pasos = [1, 1.7, 3].filter(z => z <= camara.zoom.max);
    const sig = pasos[(pasos.indexOf(zoom) + 1) % pasos.length];
    try { await cam.current?.ponerZoom(sig); setZoom(sig); } catch { /* no hay */ }
  };
  const cambiarLente = () => setLente(cam.current.siguiente());

  const sumar = useCallback(codigo => {
    const leido = String(codigo).trim();
    if (!leido) return;
    const prod = codigoDe(leer().inventory, leido);
    if (!prod && esPagina(leido)) { setPagina(true); return; }
    pitar(); setPagina(false);
    if (contexto?.alCodigo) { cerrar(); contexto.alCodigo(leido); return; }
    // La etiqueta propia y el código de fábrica son el mismo repuesto: suman en un solo renglón.
    const limpio = prod?.id || leido;
    setLeidos(ls => {
      const i = ls.findIndex(l => l.codigo === limpio);
      if (i >= 0) return ls.map((l, j) => (j === i ? { ...l, qty: l.qty + 1 } : l));
      return [{ codigo: limpio, prod, qty: 1, nombre: '', precio: '' }, ...ls];
    });
    setUltimo(() => ({ clave: Date.now(), codigo: limpio, nombre: prod?.name || 'Código nuevo', nuevo: !prod, dato: prod ? [prod.location && `En ${prod.location}`, `quedan ${prod.quantity ?? 0}`, (prod.salePrice || prod.cost) ? plata(prod.salePrice || prod.cost) : ''].filter(Boolean).join(', ') : '' }));
  }, [contexto, cerrar]);

  // El QR de un mueble o estante: solo, muestra lo que hay; con repuestos ya leídos, los guarda ahí.
  const hayLeidos = leidos.length > 0;
  const recibir = useCallback(codigo => {
    const propio = esCodigoLugar(codigo), nombre = propio && lugarDeCodigo(leer().config, codigo);
    if (!propio) { if (contexto?.alLugar) avisar('Ese no es el código de un estante', 'error'); else sumar(codigo); return; }
    if (!nombre) { avisar('Ese estante ya no existe', 'error'); return; }
    if (contexto?.alCodigo || contexto?.trabajoId) { avisar(`Ese es el código de ${nombre}. Escaneá el repuesto.`, 'error'); return; }
    pitar();
    if (contexto?.alLugar) { cerrar(); contexto.alLugar(nombre); return; }
    if (hayLeidos) { setLugar(nombre); setDestino('lugar'); setPaso('destino'); return; }
    if (contexto?.lugar) { setLugar(nombre); avisar(`Ahora guardás en ${nombre}`); return; }
    cerrar(); ir('lugar', nombre);
  }, [contexto, cerrar, sumar, hayLeidos]);

  const encontrar = useCallback(p => { pitar(); setSugeridas([]); setPlaca(normalizarPatente(p)); }, []);

  // ── Códigos de barras: varias lecturas por segundo ──
  useEffect(() => {
    if (!activo || !buscaCodigo) return;
    let vivo = true;
    (async () => {
      await prepararCodigos().catch(() => {});
      for (let i = 0; vivo; i++) {
        const t0 = performance.now();
        try {
          const r = await leerCodigo(video.current, i);
          if (!vivo) return;
          const ahora = Date.now(), p = previo.current, clave = r && (codigoDe(leer().inventory, r.texto)?.id || r.texto);
          if (r) {
            if (r.puntos) setMarca({ puntos: r.puntos, ok: !r.debil || p.texto === clave || p.debil === r.texto, t: ahora });
            if (clave === p.texto && ahora - p.t < 1500) p.t = ahora; // el mismo repuesto sigue frente a la cámara
            else if (r.debil && p.debil !== r.texto) p.debil = r.texto;
            else { previo.current = { texto: clave, t: ahora, debil: '' }; setDificil(false); recibir(r.texto); }
          }
        } catch { /* cuadro sin código */ }
        await espera(Math.max(10, 60 - (performance.now() - t0)));
      }
    })();
    return () => { vivo = false; };
  }, [activo, buscaCodigo, recibir]);

  // ── Patentes ──
  useEffect(() => {
    if (!activo || !buscaPatente) return;
    let vivo = true;
    const votos = new Map();
    (async () => {
      try { await prepararPatentes(); } catch (e) { console.error(e); return; }
      for (let i = 0; vivo; i++) {
        const [r] = await leerPatente(video.current, i).catch(() => []);
        if (!vivo) return;
        if (r) setMarca({ puntos: r.puntos, ok: r.peor > 0.45, t: Date.now() });
        if (r && r.seguro > 0.3 && !rechazadas.current.has(r.patente)) {
          const v = (votos.get(r.patente) || 0) + 1; votos.set(r.patente, v);
          const conocida = conocidas.includes(r.patente);
          // Clara: al toque. Dudosa: se sugiere y la confirma la persona. Una que ya pasó por el taller necesita menos.
          if (r.peor > 0.6 || (conocida && (r.peor > 0.35 || v >= 2)) || (r.peor > 0.45 && v >= 2)) { encontrar(r.patente); return; }
          setSugeridas([...new Set([...parecidas(r.patente, conocidas), r.patente])].filter(p => !rechazadas.current.has(p)).slice(0, 3));
        }
        await espera(80);
      }
    })();
    return () => { vivo = false; };
  }, [activo, buscaPatente, conocidas, encontrar]);

  // El contorno se va apenas deja de verse.
  useEffect(() => {
    if (!marca) return;
    const t = setTimeout(() => setMarca(null), 700);
    return () => clearTimeout(t);
  }, [marca]);

  // Si pasan unos segundos sin leer nada, se ofrece ayuda concreta.
  useEffect(() => {
    if (!activo || ultimo) return;
    const t = setTimeout(() => setDificil(true), 5000);
    return () => clearTimeout(t);
  }, [activo, ultimo]);

  const usarFoto = async archivo => {
    if (!archivo || mirando) return;
    setMirando(true); setDificil(false);
    try {
      if (archivo === 'camara') archivo = await cam.current.foto();
      const r = await leerFoto(archivo, { codigo: buscaCodigo, patente: buscaPatente });
      if (r?.codigo) recibir(r.codigo);
      else if (r?.segura || (r && conocidas.includes(r.patente))) encontrar(r.patente);
      else if (r) setSugeridas([...new Set([...parecidas(r.patente, conocidas), r.patente])].slice(0, 3));
      else avisar('No se llega a leer. Probá más derecho y con luz, o escribilo.', 'error');
    } catch (x) { console.error(x); avisar('No se pudo leer la foto', 'error'); }
    setMirando(false);
  };

  const usarTexto = e => {
    e.preventDefault();
    const t = manual.trim();
    if (!t) return;
    if (contexto?.alPatente || (buscaPatente && pareceP(t))) {
      if (normalizarPatente(t).length < 6) { avisar('Faltan letras o números en la patente', 'error'); return; }
      encontrar(t);
    } else recibir(t);
    setManual('');
  };

  // La patente leída vuelve al formulario que la pidió.
  useEffect(() => {
    if (placa && contexto?.alPatente) { cerrar(); contexto.alPatente(placa); }
  }, [placa, contexto, cerrar]);

  const cambiarQty = (codigo, q) => setLeidos(ls => (q < 1 ? ls.filter(l => l.codigo !== codigo) : ls.map(l => (l.codigo === codigo ? { ...l, qty: q } : l))));
  const cambiarNuevo = (codigo, cambios) => setLeidos(ls => ls.map(l => (l.codigo === codigo ? { ...l, ...cambios, falta: false } : l)));

  // ── Guardar ──
  // Al abrir desde un trabajo, ese auto ya viene elegido.
  const destinoActual = destino || (contexto?.trabajoId ? `t:${contexto.trabajoId}` : contexto?.lugar ? 'lugar' : '');
  const aLugar = destinoActual === 'lugar', soloLugar = !!contexto?.lugar;
  const lugares = useMemo(() => lugaresDe(inventory, config), [inventory, config]);
  const trabajoDestino = destinoActual.startsWith('t:') ? repairs.find(r => r.id === destinoActual.slice(2)) : null;
  const nuevos = leidos.filter(l => !l.prod);
  const total = leidos.reduce((s, l) => s + l.qty, 0);

  const confirmar = async () => {
    if (!destinoActual || (aLugar && !lugar)) return;
    if (nuevos.some(l => !l.nombre.trim())) {
      setLeidos(ls => ls.map(l => (!l.prod && !l.nombre.trim() ? { ...l, falta: true } : l)));
      return;
    }
    setGuardando(true);
    const entrada = destinoActual === 'entrada', contar = destinoActual === 'contar';
    const ok = await hacer(async () => {
      const items = [];
      for (const l of leidos) {
        // Si una prueba anterior falló a mitad de camino, el repuesto ya puede existir.
        const prod = l.prod || codigoDe(leer().inventory, l.codigo);
        if (prod) { items.push({ id: prod.id, name: prod.name, qty: l.qty, cost: prod.salePrice || prod.cost || 0 }); continue; }
        const name = l.nombre.trim(), cost = num(l.precio);
        const id = await guardarProducto({ name, barcode: l.codigo, sku: l.codigo, location: aLugar ? nombreLugar(lugar, lugares) : '', categoryId: '', supplier: '', salePrice: cost, cost: 0, minStock: 1, quantity: l.qty });
        items.push({ id, name, qty: l.qty, cost, nuevo: true });
      }
      if (aLugar) {
        const viejos = items.filter(x => !x.nuevo).map(x => x.id);
        if (viejos.length) await moverALugar(viejos, nombreLugar(lugar, lugares));
        return;
      }
      if (contar) {
        const cambios = items.filter(x => !x.nuevo).map(x => ({ id: x.id, delta: x.qty - (Number(leer().inventory.find(p => p.id === x.id)?.quantity) || 0) })).filter(x => x.delta);
        if (cambios.length) await ajustarVarios(cambios, 'Conteo (escáner)');
        return;
      }
      if (entrada) {
        const viejos = items.filter(x => !x.nuevo);
        if (viejos.length) await ajustarVarios(viejos.map(x => ({ id: x.id, delta: x.qty })), 'Entró mercadería (escáner)');
        return;
      }
      const partes = [...(trabajoDestino.partsUsed || [])];
      items.forEach(({ id, name, qty, cost }) => {
        const i = partes.findIndex(p => p.id === id);
        if (i >= 0) partes[i] = { ...partes[i], qty: (Number(partes[i].qty) || 0) + qty };
        else partes.push({ id, name, qty, cost });
      });
      await actualizarOrden(trabajoDestino.id, { partsUsed: partes });
    }, aLugar ? `Guardado en ${lugar}` : contar ? 'Stock corregido con lo que contaste' : entrada ? `Sumaste ${unidadesTxt(total)} al stock` : `Cargaste ${unidadesTxt(total)} a ${formatearPatente(trabajoDestino?.plate) || 'la orden'}`);
    if (!ok) { setGuardando(false); return; }
    cerrar();
    if (aLugar) ir('lugar', lugar);
    else if (!entrada && !contar) ir('orden', trabajoDestino.id);
  };

  const textoBoton = aLugar ? (lugar ? `Guardar en ${lugar}` : 'Elegí el lugar') : destinoActual === 'contar' ? 'Dejar estas cantidades' : destinoActual === 'entrada' ? `Sumar ${unidadesTxt(total)} al stock`
    : trabajoDestino ? `Cargar a ${formatearPatente(trabajoDestino.plate) || trabajoDestino.orderNumber}` : 'Elegí dónde van';

  const ayuda = camara.estado === 'permiso' ? 'La cámara está bloqueada. Dale permiso en los ajustes del navegador, o sacá una foto con el botón.'
    : camara.estado === 'error' ? 'No pudimos abrir la cámara. Sacá una foto con el botón o escribilo.'
      : camara.estado === 'cargando' ? 'Abriendo la cámara…'
        : mirando ? 'Leyendo…'
          : pagina ? 'Ese QR lleva a la página del fabricante. Apuntá al código de barras.'
          : dificil && !ultimo ? `¿No lo toma? Alejá un poco el teléfono${camara.linterna ? ', prendé la linterna' : ''} o tocá el botón redondo.`
            : contexto?.alPatente ? 'Apuntá a la patente' : contexto?.alLugar ? 'Apuntá a la etiqueta del estante' : soloLugar ? 'Escaneá uno por uno los repuestos que van acá' : buscaPatente ? 'Apuntá a un código o a una patente' : 'Apuntá al código de barras';
  const conCamara = !['permiso', 'error'].includes(camara.estado);

  return (
    <dialog ref={dialogo} className="cam" aria-label="Escáner" onCancel={e => { if (e.target !== dialogo.current) return; e.preventDefault(); cerrar(); }}>
      <video ref={video} className="cam-video" playsInline muted autoPlay onClick={() => cam.current?.enfocar()} />

      <div className="cam-arriba">
        <button className="cam-redondo" onClick={cerrar} aria-label="Cerrar escáner"><X /></button>
        <span className="cam-titulo">{contexto?.alPatente ? 'Patente' : soloLugar ? `Guardar en ${lugar}` : 'Escanear'}</span>
        <div className="cam-herr">
          {camara.zoom && <button className="cam-redondo texto" onClick={cambiarZoom} aria-label="Cambiar acercamiento">{zoom === 1 ? '1×' : zoom === 3 ? '3×' : '2×'}</button>}
          {camara.otras && <button className="cam-redondo" onClick={cambiarLente} aria-label="Probar otra cámara"><SwitchCamera /></button>}
          {leidos.length > 0 && <button className="cam-redondo" onClick={() => { setEscribir(v => !v); setLista(false); }} aria-pressed={escribir} aria-label="Escribirlo a mano"><Keyboard /></button>}
          {camara.linterna && <button className="cam-redondo" onClick={cambiarLinterna} aria-pressed={linterna} aria-label={linterna ? 'Apagar linterna' : 'Prender linterna'}>{linterna ? <ZapOff /> : <Zap />}</button>}
        </div>
      </div>

      {marca && activo && <svg className={`cam-marca ${marca.ok ? 'ok' : ''}`} aria-hidden><polygon points={marca.puntos.map(q => q.map(Math.round).join(',')).join(' ')} /></svg>}
      {ultimo && <span key={ultimo.clave} className="cam-destello" />}

      {/* ── Repuestos ── */}
      {paso === 'escanear' && !placa && (
        <div className="cam-abajo">
          {sugeridas.length > 0 && !leidos.length && (
            <div className="cam-sugeridas">
              <span>¿Es alguna de estas?</span>
              <div>{sugeridas.map(p => <button key={p} onClick={() => encontrar(p)} aria-label={`Usar ${formatearPatente(p)}`}><Patente p={p} /></button>)}</div>
            </div>
          )}
          {ultimo ? (
            <div key={ultimo.clave} className="cam-ultimo" role="status">
              <span className="medio"><b>{ultimo.nombre}</b><span>{ultimo.nuevo ? `${ultimo.codigo}. Le ponés nombre al final.` : ultimo.dato}</span></span>
              <Contador valor={leidos.find(l => l.codigo === ultimo.codigo)?.qty || 0} cambiar={q => { cambiarQty(ultimo.codigo, q); if (q < 1) setUltimo(null); }} etiqueta={ultimo.nombre} />
            </div>
          ) : !sugeridas.length && <p className="cam-ayuda" aria-live="polite">{ayuda}</p>}
          {(lista || escribir) && <div className="cam-panel">
            {lista && leidos.length > 0 && (
              <div className="cam-lista">
                {leidos.map(l => (
                  <div className="cam-item" key={l.codigo}>
                    <button className="cuerpo" onClick={() => { if (l.prod) { cerrar(); ir('producto', l.prod.id); } }} disabled={!l.prod}>
                      <span className="titulo">{l.prod?.name || 'Código nuevo'}</span>
                      <span className="detalle">{l.prod ? [l.prod.location && `En ${l.prod.location}`, `quedan ${l.prod.quantity ?? 0}`, (l.prod.salePrice || l.prod.cost) ? plata(l.prod.salePrice || l.prod.cost) : ''].filter(Boolean).join(', ') : `${l.codigo}. Le ponés nombre al final.`}</span>
                    </button>
                    <Contador valor={l.qty} cambiar={q => cambiarQty(l.codigo, q)} min={0} etiqueta={l.prod?.name || l.codigo} />
                  </div>
                ))}
              </div>
            )}
            {escribir && (
              <form className="cam-manual" onSubmit={usarTexto}>
                <input autoFocus value={manual} onChange={e => setManual(e.target.value)} placeholder={contexto?.alPatente ? 'AE 512 KD' : buscaPatente ? 'Código o patente' : 'Número del código'} aria-label="Código o patente" autoCapitalize="characters" autoComplete="off" enterKeyHint="done" />
                <button className="btn gris chico" type="submit" disabled={!manual.trim()}>Agregar</button>
              </form>
            )}
          </div>}
          <div className="cam-controles">
            {leidos.length > 0
              ? <button className="cam-lado" onClick={() => { setLista(v => !v); setEscribir(false); }} aria-expanded={lista}><b>{total}</b><span>{lista ? 'Ocultar' : 'Ver lista'}</span></button>
              : <span />}
            {conCamara
              ? <button className={`cam-disparo ${mirando ? 'leyendo' : ''}`} disabled={mirando || camara.estado !== 'ok'} onClick={() => usarFoto('camara')} aria-label="Sacar foto y leer" />
              : <label className={`cam-disparo ${mirando ? 'leyendo' : ''}`}><input className="oculto" type="file" accept="image/*" capture="environment" disabled={mirando} onChange={e => { usarFoto(e.target.files[0]); e.target.value = ''; }} aria-label="Leer desde una foto" /></label>}
            {leidos.length > 0
              ? <button className="cam-listo" onClick={() => { setPaso('destino'); setLista(false); setEscribir(false); }}>Listo</button>
              : <button className="cam-lado" onClick={() => setEscribir(v => !v)} aria-pressed={escribir}><Keyboard /><span>Escribir</span></button>}
          </div>
        </div>
      )}

      {paso === 'destino' && (
        <div className="cam-hoja">
          <h2>{soloLugar ? 'Guardar acá' : '¿Qué hacés con'} {total === 1 ? 'este repuesto' : `estos ${total} repuestos`}{!soloLugar && '?'}</h2>
          {!soloLugar && <div className="cam-opciones" role="radiogroup" aria-label="Destino">
            {abiertos.length > 0 && <p className="cam-sub">Cargar a un auto del taller</p>}
            {abiertos.map(r => (
              <button key={r.id} role="radio" aria-checked={destinoActual === `t:${r.id}`} className="cam-opcion" onClick={() => setDestino(`t:${r.id}`)}>
                <Patente p={formatearPatente(r.plate) || r.orderNumber} />
                <span className="cuerpo"><span className="titulo">{r.vehicle || 'Vehículo'}</span><span className="detalle">{r.clientName || r.description}</span></span>
                <span className="radio" />
              </button>
            ))}
            <p className="cam-sub">Otra cosa</p>
            <button role="radio" aria-checked={destinoActual === 'entrada'} className="cam-opcion" onClick={() => setDestino('entrada')}>
              <span className="cam-icono"><PackagePlus /></span>
              <span className="cuerpo"><span className="titulo">Entró mercadería</span><span className="detalle">Suma las cantidades al stock</span></span>
              <span className="radio" />
            </button>
            <button role="radio" aria-checked={destinoActual === 'contar'} className="cam-opcion" onClick={() => setDestino('contar')}>
              <span className="cam-icono"><ClipboardCheck /></span>
              <span className="cuerpo"><span className="titulo">Estoy contando el stock</span><span className="detalle">Corrige la cantidad de lo que escaneaste</span></span>
              <span className="radio" />
            </button>
            <button role="radio" aria-checked={aLugar} className="cam-opcion" onClick={() => setDestino('lugar')}>
              <span className="cam-icono"><Warehouse /></span>
              <span className="cuerpo"><span className="titulo">Guardarlos en un estante</span><span className="detalle">Anota dónde están, sin tocar la cantidad</span></span>
              <span className="radio" />
            </button>
          </div>}
          {aLugar && !soloLugar && <Campo etiqueta="¿En cuál?" ayuda="También podés seguir escaneando y leer la etiqueta del estante."><input value={lugar} onChange={e => setLugar(e.target.value)} list="cam-lugares" placeholder="Estante 3" autoComplete="off" /></Campo>}
          <datalist id="cam-lugares">{lugares.map(l => <option key={l.nombre} value={l.nombre} />)}</datalist>
          {destinoActual === 'contar' && leidos.some(l => l.prod) && <div className="cam-lista">{leidos.filter(l => l.prod).map(l => <div className="cam-item" key={l.codigo}><span className="cuerpo"><span className="titulo">{l.prod.name}</span><span className="detalle">{l.qty === (Number(l.prod.quantity) || 0) ? `Hay ${l.qty}, coincide` : `Decía ${l.prod.quantity || 0}, contaste ${l.qty}`}</span></span><Contador valor={l.qty} cambiar={q => cambiarQty(l.codigo, Math.max(1, q))} min={1} etiqueta={l.prod.name} /></div>)}</div>}
          {nuevos.length > 0 && destinoActual && (
            <div className="cam-nuevos">
              <p className="cam-sub">{nuevos.length === 1 ? 'Este código no está en tu stock' : 'Estos códigos no están en tu stock'}</p>
              {nuevos.map(l => (
                <div className="cam-nuevo" key={l.codigo}>
                  <Campo etiqueta="Nombre" error={l.falta && 'Poné un nombre'}><input value={l.nombre} onChange={e => cambiarNuevo(l.codigo, { nombre: e.target.value })} placeholder={`Código ${l.codigo}`} /></Campo>
                  <Campo etiqueta="Precio"><Plata valor={l.precio} cambiar={precio => cambiarNuevo(l.codigo, { precio })} /></Campo>
                </div>
              ))}
            </div>
          )}
          <div className="cam-acciones">
            <button className="btn gris" onClick={() => setPaso('escanear')}>Seguir escaneando</button>
            <button className="btn primario" disabled={!destinoActual || (aLugar && !lugar.trim()) || guardando} onClick={confirmar}>{guardando ? 'Guardando…' : textoBoton}</button>
          </div>
          <button className="cam-descartar" onClick={cerrar}>Era para consultar, no guardar nada</button>
        </div>
      )}

      {/* ── Patente ── */}
      {placa && !contexto?.alPatente && (
        <div className="cam-hoja">
          <EsEste key={placa} placa={placa} corregir={encontrar} otra={() => { rechazadas.current.add(placa); setPlaca(''); }} alIr={cerrar} />
        </div>
      )}
    </dialog>
  );
}
