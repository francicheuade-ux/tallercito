import { useState } from 'react';
import { History, Pencil, Phone, MessageCircle, Printer, Trash2, Plus, ScanLine, Camera, DollarSign, FileText, FolderOpen } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { actualizarOrden, actualizarPresupuesto, borrarOrden, quitarCobro, facturar } from '../nucleo/acciones';
import { ESTADOS, estadoDe, proximoEstado, estadoCobro, saldoDe, totalDe, totalACobrar, plata, fechaCorta, hace, numeroOrden, faltaFacturar, ordenDeOrganismo, mensajeWhatsApp, telefonoWhatsApp, esAdmin } from '../nucleo/reglas';
import Renglones from '../ui/Renglones';
import { hallazgos, historialDe, mensajeListo, vehiculoDe } from '../nucleo/proceso';
import { imprimirOrden } from '../nucleo/imprimir';
import { Cabecera, Patente, Estado, Boton, Confirmar, Pliegue, Vacio } from '../ui/piezas';
import { PanelTrabajo, PanelRevision, HojaEntrega } from '../ui/PanelesOrden';
import DelTaller from '../ui/DelTaller';
import HojaVehiculo from '../ui/HojaVehiculo';
import Adjuntos from '../ui/Adjuntos';
import HojaCarpeta from '../ui/HojaCarpeta';
import { PanelDiagnostico } from '../ui/PanelDiagnostico';
import { HojaCobro, HojaFactura } from '../ui/HojasOrden';
import HojaPrecio from '../ui/HojaPrecio';
import { useUnidos } from '../ui/usePrecio';
import { mismoPrecio, guardable, precioDe } from '../nucleo/precio';
import { ultimaDe } from '../nucleo/aprobacion';
import { escanear, hacer, avisar } from '../ui/avisos';
import { BotonImprimirFactura } from '../ui/FacturaArca';
import { useServidor } from '../nucleo/servidor';
import { PanelGanancia } from '../ui/Ganancia';
import { BotonHablar } from '../ui/Hablar';
import { ir, reemplazar, useCompu } from '../ui/ruta';

export default function Orden({ id }) {
  const r = useDato('repairs').find(x => x.id === id);
  const clients = useDato('clients'), repairs = useDato('repairs'), vehicles = useDato('vehicles');
  const config = useDato('config');
  const budgets = useDato('budgets');
  const emite = !!useServidor().factura;
  const admin = esAdmin(useDato('sesion'));
  const [hoja, setHoja] = useState('');
  const plegar = !useCompu(), [fotos, setFotos] = useState(0);
  const [cobroABorrar, setCobroABorrar] = useState(-1);
  const aprobaciones = useDato('aprobaciones'), unidos = useUnidos({ r });
  if (!r) return <Vacio titulo="Esta orden ya no existe"><button className="btn" onClick={() => reemplazar('taller')}>Ir al taller</button></Vacio>;

  const cliente = clients.find(c => c.id === r.clientId);
  const tel = cliente?.phone || r.clientPhone;
  const estado = estadoDe(r), sig = proximoEstado(r);
  const cobro = estadoCobro(r), saldo = saldoDe(r), total = totalDe(r), aCobrar = totalACobrar(r);
  const facturaPendiente = faltaFacturar(r, clients);
  const cerrar = () => setHoja('');
  const auto = vehiculoDe(r, vehicles) || (r.plate ? { sinFicha: true, plate: r.plate, make: r.vehicle || '', clientName: r.clientName || '' } : null);
  const antes = auto ? historialDe(auto, repairs, vehicles).filter(x => x.id !== id).length : 0;
  const papel = unidos?.b, numero = Number(papel?.budgetNumber) || '', si = papel && ultimaDe(papel, aprobaciones);
  const aprobado = r.aprobado || (si?.respuesta === 'si' ? si : null);
  const nombre = (r.clientName || '').split(' ')[0];
  const aviso = mensajeListo(r);

  // Un solo botón grande: lo que sigue.
  let accion;
  if (sig && estado.id !== 'listo') accion = <Boton className="btn primario" alTocar={() => actualizarOrden(id, { status: sig.id })} exito={sig.paso}>{estado.accion}</Boton>;
  else if (facturaPendiente) accion = <button className="btn primario" onClick={() => setHoja('factura')}>{emite && admin ? 'Emitir factura' : 'Cargar factura'}</button>;
  else if (saldo > 0 && (estado.id === 'entregado' || !r.oc)) accion = <button className="btn primario" onClick={() => setHoja('cobro')}>Cobrar {plata(saldo)}</button>;
  else if (sig) accion = <button className="btn primario" onClick={() => setHoja('entrega')}>Entregar auto</button>;

  return (
    <>
      <Cabecera titulo={`Orden ${numeroOrden(r)}`} detalle={`Entró ${hace(r.date)}`} atras={['taller']}>
        <button className="icono-btn" onClick={() => imprimirOrden(r, config.tallerConfig) || avisar('El navegador bloqueó la ventana. Permití las ventanas emergentes.', 'error')} aria-label="Imprimir orden"><Printer /></button>
        <button className="icono-btn" onClick={() => ir('orden', id, 'editar')} aria-label="Editar orden"><Pencil /></button>
      </Cabecera>
      <div className="dos">
        <div className="pila">
          <section className="panel auto-panel">
            <div className="fila-auto"><Patente p={r.plate} grande /><div><h2>{r.vehicle || 'Vehículo sin datos'}</h2><p className="suave">{[r.km && `${Number(r.km).toLocaleString('es-AR')} km`, r.interno && `interno ${r.interno}`, r.dependencia].filter(Boolean).join(', ')}</p></div></div>
            {r.description && <p style={{ whiteSpace: 'pre-wrap' }}>{r.description}</p>}
            <div className="pasos" role="group" aria-label="Etapa">
              {ESTADOS.map((e, i) => <button key={e.id} className={e === estado ? 'actual' : i < ESTADOS.indexOf(estado) ? 'hecho' : ''} aria-current={e === estado ? 'step' : undefined} onClick={() => e !== estado && (e.id === 'entregado' ? setHoja('entrega') : hacer(() => actualizarOrden(id, { status: e.id }), e.paso))}>{e.paso}</button>)}
            </div>
            {r.notes && <p className="nota-caja">{r.notes}</p>}
            {antes > 0 && <button className="btn gris ancho" style={{ marginTop: 12 }} onClick={() => setHoja('historial')}><History />Ver historial del auto ({antes})</button>}
          </section>

          {plegar && <div className="rapidos">
            {estado.id !== 'entregado' && <><BotonHablar r={r} /><button className="btn" onClick={() => escanear({ trabajoId: id })}><ScanLine />Repuestos</button></>}
            <button className="btn" onClick={() => document.getElementById(`archivo-${id}`)?.click()}><Camera />Fotos</button>
            <button className="btn" onClick={() => setHoja('precio')}><DollarSign />Precio</button>
          </div>}

          <PanelTrabajo r={r} sinHablar={plegar} />
          <DelTaller r={r} />
          <section className="panel">
            <div className="titulo-panel"><h2>Precio</h2>{total > 0 && <button className="enlace" onClick={() => setHoja('precio')}>Cambiar</button>}</div>
            {total > 0 || r.partsUsed?.length ? <Renglones x={r} total={total} /> : <p className="suave">Podés ponerlo ahora o más adelante.</p>}
            {aprobado && <p className="suave chica" style={{ marginTop: 10 }}>{aprobado.nombre} aprobó {plata(aprobado.total)} el {fechaCorta(aprobado.fecha)}.{total > aprobado.total && ` Ahora son ${plata(total - aprobado.total)} más.`}</p>}
            {papel && !r.factura && !mismoPrecio(r, papel) && total !== totalDe(papel) && <div className="alerta calma" style={{ marginTop: 10 }}><span>El presupuesto {numero} dice {totalDe(papel) ? plata(totalDe(papel)) : 'sin precio'}. <Boton className="enlace" style={{ minHeight: 0 }} alTocar={() => actualizarPresupuesto(papel.id, guardable(precioDe(r)))} exito="Presupuesto al día">Pasarle estos precios</Boton></span></div>}
            {aCobrar !== total && aCobrar > 0 && <div className="alerta" style={{ marginTop: 10 }}>{r.montoOC ? 'La orden de compra es por' : 'El total acordado es'} {plata(aCobrar)}: se cobra ese importe.</div>}
            <div className="botones precio-orden">
              {!total && !plegar && <button className="btn" onClick={() => setHoja('precio')}>Poner precio</button>}
              {papel ? <button className="btn" onClick={() => ir('presupuesto', papel.id)}><FileText />Ver presupuesto {numero}</button>
                : !r.historico && <button className="btn" onClick={() => setHoja('presupuesto')}><FileText />Hacer presupuesto</button>}
              {estado.id !== 'entregado' && !plegar && <button className="btn gris" onClick={() => escanear({ trabajoId: id })}><ScanLine />Escanear repuestos</button>}
            </div>
          </section>

          <Pliegue plegar={plegar} titulo="Fotos" dato={fotos || ''}><Adjuntos id={id} titulo="Fotos" alContar={setFotos} /></Pliegue>
          <Pliegue plegar={plegar} titulo="Diagnóstico" dato={(r.fallas || []).map(x => x.codigo).join(', ')}><PanelDiagnostico r={r} tel={tel} /></Pliegue>
          <Pliegue plegar={plegar} titulo="Recepción y control" dato={hallazgos(r).length ? `${hallazgos(r).length} para ver` : ''}><div className="con-titulos"><PanelRevision r={r} tel={tel} /></div></Pliegue>
        </div>

        <div className="pila">
          <Pliegue plegar={plegar && estado.id !== 'listo'} titulo="Cliente" dato={r.clientName}><section className="panel">
            <div className="titulo-panel"><h2>{r.clientName || 'Sin cliente'}</h2>{cliente && <button className="enlace" onClick={() => ir('cliente', cliente.id)}>Ver ficha</button>}</div>
            {telefonoWhatsApp(tel) ? (
              <div className="botones">
                <a className="btn" href={mensajeWhatsApp(tel, estado.id === 'listo' ? aviso : `Hola ${nombre}, `)} target="_blank" rel="noreferrer"><MessageCircle />{estado.id === 'listo' ? 'Avisar que está listo' : 'WhatsApp'}</a>
                <a className="btn" href={`tel:${tel}`}><Phone />Llamar</a>
              </div>
            ) : <p className="suave">Sin teléfono cargado.</p>}
          </section></Pliegue>

          <Pliegue plegar={plegar} titulo="Cobro" dato={cobro.texto}><section className="panel">
            <div className="titulo-panel"><h2>Cobro</h2><Estado tipo={cobro.tipo}>{cobro.texto}</Estado></div>
            {(r.payments || []).length > 0 && (
              <div className="renglones">
                {r.payments.map((p, i) => (
                  <div key={i} style={{ alignItems: 'center' }}><span>{fechaCorta(p.date)}{p.medio && `, ${p.medio.toLowerCase()}`}{p.retenciones > 0 && <span className="d">y {plata(p.retenciones)} de retenciones</span>}</span>
                    <span>{plata(p.amount)} <button className="icono-btn" style={{ display: 'inline-grid', verticalAlign: 'middle', marginBlock: -6 }} onClick={() => setCobroABorrar(i)} aria-label="Quitar cobro"><Trash2 /></button></span></div>
                ))}
              </div>
            )}
            {r.historico && <p className="suave">Viene del programa anterior, que no guardaba los cobros. No cuenta como deuda.</p>}
            {saldo > 0 && <button className="btn ancho" style={{ marginTop: 8 }} onClick={() => setHoja('cobro')}><Plus />{r.payments?.length ? 'Otro cobro' : 'Registrar cobro o seña'}</button>}
          </section></Pliegue>

          {admin && !r.historico && <Pliegue plegar={plegar} titulo="Ganancia"><PanelGanancia r={r} /></Pliegue>}

          {!r.historico && (ordenDeOrganismo(r, clients) || r.factura || aCobrar > 0) && <Pliegue plegar={plegar} titulo="Factura" dato={r.factura ? `${r.factura.tipo} ${r.factura.numero || ''}` : 'Sin cargar'}>
            <section className="panel">
              <div className="titulo-panel"><h2>Factura</h2>{r.factura && !r.factura.cae && <button className="enlace" onClick={() => setHoja('factura')}>Cambiar</button>}</div>
              {r.oc && <p>Orden de compra {r.oc.numero} por {plata(r.oc.monto)}</p>}
              {r.factura ? <><p>{r.factura.tipo} {r.factura.numero}<br /><span className="suave">{fechaCorta(r.factura.fecha)}, {plata(r.factura.monto)}{r.factura.cae && `, CAE ${r.factura.cae}`}</span></p>{r.factura.cae ? <><BotonImprimirFactura f={r.factura} /><p className="suave chica nota-fuente">Para anularla hace falta una nota de crédito, desde la web de ARCA.</p></> : <Boton className="enlace rojo" alTocar={() => facturar(id, null)} exito="Factura quitada">Quitar factura</Boton>}</>
                : <button className="btn ancho" style={{ marginTop: 8 }} onClick={() => setHoja('factura')}>{r.facturaPendiente ? 'Terminar de emitir la factura' : emite && admin ? 'Emitir factura' : 'Cargar factura'}</button>}
            </section>
          {(ordenDeOrganismo(r, clients) || r.factura) && <Adjuntos id={`factura-${id}`} titulo="Factura adjunta" pdf />}
          </Pliegue>}
          {!r.historico && ordenDeOrganismo(r, clients) && <button className="btn" onClick={() => setHoja('carpeta')}><FolderOpen />Carpeta en PDF</button>}
          {!r.factura?.cae && !r.facturaPendiente && <button className="enlace rojo" style={{ justifySelf: 'center' }} onClick={() => setHoja('borrar')}><Trash2 />Borrar orden</button>}
        </div>
      </div>
      {accion && <div className="siguiente">{accion}</div>}

      <HojaCarpeta b={budgets.find(b => b.id === r.budgetId)} r={r} abierta={hoja === 'carpeta'} cerrar={cerrar} />
      {auto && <HojaVehiculo v={auto} abierta={hoja === 'historial'} cerrar={cerrar} />}
      <HojaCobro r={r} abierta={hoja === 'cobro'} cerrar={cerrar} />
      <HojaFactura r={r} abierta={hoja === 'factura'} cerrar={cerrar} />
      <HojaEntrega r={r} abierta={hoja === 'entrega'} cerrar={cerrar} />
      <HojaPrecio r={r} abierta={hoja === 'precio'} cerrar={cerrar} />
      <HojaPrecio r={r} nuevo abierta={hoja === 'presupuesto'} cerrar={cerrar} />
      <Confirmar abierta={hoja === 'borrar'} cerrar={cerrar} titulo="¿Borrar esta orden?" texto={`Se borra para siempre${r.payments?.length ? ', con sus cobros' : ''}. Los repuestos vuelven al stock.`} boton="Borrar orden" accion={() => borrarOrden(id)} exito="Orden borrada" luego={() => reemplazar('taller')} />
      <Confirmar abierta={cobroABorrar >= 0} cerrar={() => setCobroABorrar(-1)} titulo="¿Quitar este cobro?" texto="Deja de contar en la caja y la orden vuelve a figurar con esa deuda." boton="Quitar cobro" accion={() => quitarCobro(id, cobroABorrar)} exito="Cobro quitado" luego={() => setCobroABorrar(-1)} />
    </>
  );
}
