import { useEffect, useState } from 'react';
import { dias } from '../nucleo/config';
import { Printer } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { facturar, guardarPase, reservarFactura } from '../nucleo/acciones';
import { armarFactura, condicionDe, tipoPara, CONDICIONES } from '../nucleo/arca';
import { aFecha, detalleFactura, diaISO, fechaCorta, hoyISO, ordenDeOrganismo, plata, totalACobrar } from '../nucleo/reglas';
import { codigoGuardado, pedirFactura } from '../nucleo/servidor';
import { imprimirFactura, prepararFactura } from '../nucleo/imprimirFactura';
import { PedirCodigo } from './Investigar';
import { Campo, Plata } from './piezas';
import { avisar } from './avisos';
import { ir } from './ruta';

const solo = v => String(v || '').replace(/\D/g, '');
const sumarDias = (iso, n) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + n); return diaISO(d); };
const numeroDe = (pv, n) => `${String(pv).padStart(4, '0')}-${String(n).padStart(8, '0')}`;

export function BotonImprimirFactura({ f, className = 'btn ancho' }) {
  const [listo, setListo] = useState(false);
  useEffect(() => { let vivo = true; prepararFactura(f).then(() => vivo && setListo(true), () => avisar('No se pudo armar el QR de la factura', 'error')); return () => { vivo = false; }; }, [f]);
  return <button type="button" className={className} disabled={!listo} onClick={() => imprimirFactura(f) || avisar('El navegador bloqueó la ventana. Permití las ventanas emergentes.', 'error')}><Printer />Imprimir o PDF</button>;
}

// Revisar, confirmar, emitir. El número queda anotado en la orden antes de pedir la factura.
export default function FacturaArca({ r, modo, cerrar, aMano }) {
  const clients = useDato('clients'), repairs = useDato('repairs'), { tallerConfig: t = {}, arcaPase = {} } = useDato('config');
  const cliente = clients.find(c => c.id === r.clientId), organismo = ordenDeOrganismo(r, clients), condicion = condicionDe(cliente, organismo), prueba = modo !== 'real';
  const pend = prueba ? null : r.facturaPendiente;
  const [hayCodigo, setHayCodigo] = useState(!!codigoGuardado()), [f, setF] = useState(() => ({ monto: String(totalACobrar(r) || ''), detalle: detalleFactura(r), fecha: hoyISO(), vence: sumarDias(hoyISO(), organismo ? dias('vence') : 0) }));
  const [lista, setLista] = useState(null), [corre, setCorre] = useState(false), [err, setErr] = useState(''), [hecha, setHecha] = useState(null);
  if (!hayCodigo) return <PedirCodigo alGuardar={() => setHayCodigo(true)} />;

  const pedir = async datos => {
    try {
      const x = await pedirFactura({ ...datos, modo, pase: arcaPase[modo] });
      if (x.pase) guardarPase(modo, x.pase).catch(() => {});
      return x;
    } catch (e) {
      if (e.datos.pase) guardarPase(modo, e.datos.pase).catch(() => {});
      if (e.datos.codigo) setHayCodigo(false);
      throw e;
    }
  };
  const correr = async paso => { setCorre(true); setErr(''); try { await paso(); } catch (e) { setErr(e.message || 'No se pudo. Probá de nuevo.'); } setCorre(false); };

  const revisar = e => {
    e.preventDefault();
    correr(async () => {
      const x = armarFactura({ tipo: tipoPara(condicion), fecha: f.fecha, detalle: f.detalle, monto: f.monto, numero: '' }, cliente, condicion);
      if (x.monto <= 0) throw new Error('Poné el importe de la factura');
      if (!x.detalle) throw new Error('Falta el detalle');
      if (x.arca.CbteTipo === 1 && x.arca.DocTipo !== 80) throw new Error('Para la Factura A cargá el CUIT en la ficha del cliente');
      if (organismo && x.arca.DocTipo !== 80) throw new Error('Cargá el CUIT del organismo en la ficha del cliente');
      const p = await pedir({ accion: 'proxima', tipo: x.arca.CbteTipo });
      if (p.modo !== modo) throw new Error('Cambió el modo de facturación. Cerrá y volvé a abrir la app.');
      const emp = (t.empresas || []).find(y => solo(y.cuit) === p.cuit);
      if (!emp?.direccion || !emp.iibb || !emp.inicio) throw new Error(`En Ajustes, Empresas, completá la que tiene CUIT ${p.cuit}: dirección, Ingresos Brutos e inicio de actividades.`);
      const entro = aFecha(r.date) ? diaISO(aFecha(r.date)) : f.fecha;
      setLista({ ...x, origen: 'arca', puntoVenta: p.puntoVenta, nro: p.nro, numero: numeroDe(p.puntoVenta, p.nro), emisor: { nombre: emp.nombre, cuit: p.cuit, direccion: emp.direccion, iibb: emp.iibb, inicio: emp.inicio }, receptor: { nombre: cliente?.name || r.clientName || 'Consumidor final', domicilio: cliente?.direccion || '' },
        arca: { ...x.arca, desde: entro > f.fecha ? f.fecha : entro, hasta: f.fecha, vence: f.vence } });
    });
  };
  const emitir = (x, reintento) => correr(async () => {
    const a = x.arca;
    if (!prueba && !reintento) await reservarFactura(r.id, x);
    let y;
    try {
      y = await pedir({ accion: 'emitir', nro: x.nro, reintento, factura: { tipo: a.CbteTipo, docTipo: a.DocTipo, docNro: a.DocNro, condicion: a.CondicionIVAReceptorId, total: x.monto, ...Object.fromEntries([['fecha', x.fecha], ['desde', a.desde], ['hasta', a.hasta], ['vence', a.vence]].map(([k, v]) => [k, v.replace(/-/g, '')])) } });
    } catch (e) {
      // Solo se suelta el número cuando ARCA dijo que no. Ante la duda queda pendiente.
      if (!prueba && (e.datos.tomado || e.datos.rechazada)) { await reservarFactura(r.id, null); setLista(null); }
      throw e;
    }
    const final = { ...x, cae: y.cae, caeVence: y.caeVence, ...(prueba ? { prueba: true } : {}) };
    if (!prueba) {
      if (repairs.some(o => o.id !== r.id && o.factura?.cae === y.cae)) { await reservarFactura(r.id, null); setLista(null); throw new Error('Esa factura es de otra orden. No se emitió ninguna para esta.'); }
      await facturar(r.id, final);
      avisar(y.recuperada ? 'La factura ya había salido. Quedó cargada.' : 'Factura emitida');
    }
    setHecha(final);
  });

  const mostrar = lista || pend;
  return (
    <div className="formulario">
      {prueba && <div className="alerta">Modo prueba: la factura no vale y no se guarda en la orden.</div>}
      {err && <div className="alerta mal" role="alert">{err}</div>}
      {hecha ? <><div className="alerta hecho"><span>{prueba ? 'ARCA aprobó la prueba' : `${hecha.tipo} ${hecha.numero} emitida`}, CAE {hecha.cae}</span></div><BotonImprimirFactura f={hecha} className="btn primario" /><button className="btn" onClick={cerrar}>Listo</button></>
        : mostrar ? <>
          {!lista && <p>Esta factura quedó a medio emitir. Al terminarla se revisa primero si ya salió, así no se hace dos veces.</p>}
          <div className="renglones">
            <div><span>{mostrar.tipo}</span><span>{mostrar.numero}</span></div>
            <div><span>Para</span><span>{mostrar.receptor.nombre}<span className="d">{CONDICIONES.find(c => c.id === mostrar.arca.CondicionIVAReceptorId)?.titulo}{mostrar.arca.DocTipo !== 99 && `, ${mostrar.arca.DocNro}`}</span></span></div>
            <div><span>Fecha</span><span>{fechaCorta(mostrar.fecha)}<span className="d">Vence {fechaCorta(mostrar.arca.vence)}</span></span></div>
            <div><span>IVA incluido</span><span>{plata(mostrar.iva)}</span></div>
            <div className="total"><span>Total</span><span>{plata(mostrar.monto)}</span></div>
          </div>
          <p className="nota-caja">{mostrar.detalle}</p>
          {!prueba && lista && <p className="suave chica">Una vez emitida no se borra: para anularla hace falta una nota de crédito.</p>}
          <button className="btn primario" disabled={corre} onClick={() => emitir(mostrar, !!pend)}>{corre ? 'Hablando con ARCA' : pend ? 'Terminar de emitir' : prueba ? 'Emitir de prueba' : `Emitir por ${plata(mostrar.monto)}`}</button>
          {lista && !pend && <button className="btn" disabled={corre} onClick={() => setLista(null)}>Corregir</button>}
        </> : (
          <form className="formulario" onSubmit={revisar}>
            <p className="suave chica">{tipoPara(condicion)} para {r.clientName || 'consumidor final'}: {CONDICIONES.find(c => c.id === condicion).titulo.toLowerCase()}{cliente?.cuit ? `, ${cliente.cuit}` : ', sin CUIT cargado'}.{r.clientId && <> <button type="button" className="enlace" onClick={() => ir('cliente', r.clientId)}>Ver ficha</button></>}</p>
            <Campo etiqueta="Detalle"><textarea value={f.detalle} onChange={e => setF({ ...f, detalle: e.target.value })} maxLength={1500} /></Campo>
            <Campo etiqueta="Importe, con IVA"><Plata valor={f.monto} cambiar={monto => setF({ ...f, monto })} /></Campo>
            <div className="par"><Campo etiqueta="Fecha"><input type="date" value={f.fecha} onChange={e => e.target.value && setF({ ...f, fecha: e.target.value, vence: e.target.value > f.vence ? e.target.value : f.vence })} /></Campo><Campo etiqueta="Vence el pago"><input type="date" min={f.fecha} value={f.vence} onChange={e => e.target.value && setF({ ...f, vence: e.target.value })} /></Campo></div>
            <button className="btn primario" disabled={corre}>{corre ? 'Hablando con ARCA' : 'Revisar factura'}</button>
          </form>
        )}
      {!hecha && !pend && !corre && <button type="button" className="enlace" onClick={aMano}>Ya la hice en ARCA, cargar el número</button>}
    </div>
  );
}
