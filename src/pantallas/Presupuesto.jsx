import { useState } from 'react';
import { Copy, FolderOpen, LayoutTemplate, MessageCircle, Pencil, Printer, ReceiptText, Trash2 } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { duplicarPresupuesto, borrarPresupuesto, pasarATaller } from '../nucleo/acciones';
import { ETAPAS, etapaDe, totalDe, plata, fechaLarga, esOrganismo, mensajeWhatsApp, telefonoWhatsApp, formatearPatente, fechaCorta } from '../nucleo/reglas';
import { mensaje } from '../nucleo/config';
import { imprimirPresupuesto } from '../nucleo/imprimir';
import { Cabecera, Patente, Boton, Confirmar, Vacio } from '../ui/piezas';
import HojaOC from '../ui/HojaOC';
import HojaFacturar from '../ui/HojaFacturar';
import { BotonImprimirFactura } from '../ui/FacturaArca';
import HojaCarpeta from '../ui/HojaCarpeta';
import Adjuntos from '../ui/Adjuntos';
import PanelAprobar from '../ui/PanelAprobar';
import { avisar } from '../ui/avisos';
import { ir, reemplazar } from '../ui/ruta';
import Renglones from '../ui/Renglones';
import HojaPrecio from '../ui/HojaPrecio';

export default function Presupuesto({ id }) {
  const b = useDato('budgets').find(x => x.id === id);
  const cliente = useDato('clients').find(c => c.id === b?.clientId);
  const repairs = useDato('repairs');
  const taller = useDato('config').tallerConfig || {};
  const [hoja, setHoja] = useState('');
  if (!b) return <Vacio titulo="Este presupuesto ya no existe"><button className="btn" onClick={() => reemplazar('presupuestos')}>Ver presupuestos</button></Vacio>;
  const etapa = etapaDe(b), total = totalDe(b), i = ETAPAS.findIndex(e => e.id === etapa);
  const organismo = esOrganismo(cliente || { name: b.clientName }) || !!b.oc;
  const etapas = organismo ? ETAPAS : ETAPAS.filter(e => e.id !== 'oc');
  const orden = repairs.find(r => r.id === b.repairId);
  const empresa = (taller.empresas || []).find(e => e.id === b.empresaId) || taller.empresas?.[0] || { nombre: taller.nombre };
  const tel = cliente?.phone || b.clientPhone;
  const dif = b.oc?.monto ? b.oc.monto - total : 0;
  const cerrar = () => setHoja(''), factura = orden?.factura;
  const facturar = clase => <button className={`btn ${clase}`} onClick={() => setHoja('factura')}><ReceiptText />{orden?.facturaPendiente ? 'Terminar la factura' : 'Facturar'}</button>;
  const terminado = orden && ['listo', 'entregado'].includes(orden.status);
  const texto = mensaje('presupuesto', { taller: empresa.nombre, auto: b.vehicle, patente: formatearPatente(b.plate), trabajo: b.description, total: plata(total) });
  const alTaller = <Boton className="btn primario" alTocar={() => pasarATaller(b)} exito="Orden abierta" luego={o => ir('orden', o)}>Pasar al taller</Boton>;

  return (
    <>
      <Cabecera titulo={b.budgetNumber ? `Presupuesto ${Number(b.budgetNumber)}` : 'Presupuesto'} detalle={fechaLarga(b.createdAt || b.date)} atras={['presupuestos']}>
        <Boton className="icono-btn" alTocar={() => duplicarPresupuesto(b)} exito="Copia creada" luego={n => ir('presupuesto', n, 'editar')} aria-label="Duplicar presupuesto" title="Duplicar"><Copy /></Boton>
        <button className="icono-btn" onClick={() => ir('presupuesto', id, 'editar')} aria-label="Editar presupuesto" title="Editar"><Pencil /></button>
      </Cabecera>
      <div className="dos">
        <div className="pila">
          <section className="panel auto-panel">
            <div className="fila-auto"><Patente p={b.plate} grande /><div><h2>{b.vehicle}</h2><p className="suave">{[b.clientName, b.interno && `interno ${b.interno}`, b.dependencia].filter(Boolean).join(', ')}</p></div></div>
            <div className="pasos">{etapas.map(e => { const j = ETAPAS.indexOf(e); return <div key={e.id} className={j === i ? 'actual' : j < i && (e.id !== 'oc' || b.oc) ? 'hecho' : ''} aria-current={j === i ? 'step' : undefined}>{e.titulo}</div>; })}</div>
          </section>
          <section className="panel"><div className="titulo-panel"><h2>Qué incluye</h2>{total > 0 && <button className="enlace" onClick={() => setHoja('precio')}>Cambiar precio</button>}</div>{b.description && <p style={{ marginBottom: 10, whiteSpace: 'pre-wrap' }}>{b.description}</p>}<Renglones x={b} total={total} />{!total && <button className="btn primario ancho" style={{ marginTop: 12 }} onClick={() => setHoja('precio')}>Poner precio</button>}{b.notes && <p className="nota-caja" style={{ marginTop: 12 }}>{b.notes}</p>}</section>
        </div>
        <div className="pila">
          {!organismo && (!orden || (b.deOrden && !factura && orden.status !== 'entregado')) && <PanelAprobar b={b} empresa={empresa} tel={tel} />}
          <section className="panel">
            <h2>{organismo || orden ? 'Enviar' : 'Otras formas de enviarlo'}</h2>
            <div className="botones">
              <button className="btn" onClick={() => ir('presupuesto', id, 'hoja')}><LayoutTemplate />Cambiar la hoja</button>
              <button className="btn" onClick={() => imprimirPresupuesto(b, empresa) || avisar('El navegador bloqueó la ventana. Permití las ventanas emergentes.', 'error')}><Printer />Imprimir o PDF</button>
              {telefonoWhatsApp(tel) && <a className="btn" href={mensajeWhatsApp(tel, texto)} target="_blank" rel="noreferrer"><MessageCircle />{organismo || orden ? 'WhatsApp' : 'Solo el texto'}</a>}
              {organismo && <button className="btn" onClick={() => setHoja('carpeta')}><FolderOpen />Carpeta en PDF</button>}
            </div>
          </section>
          {organismo && !b.oc && orden && !factura && (
            <section className="panel"><h2>Orden de compra</h2><p className="suave" style={{ marginBottom: 12 }}>Cuando te la manden, cargala acá.</p><button className="btn" onClick={() => setHoja('oc')}>Cargar orden de compra</button></section>
          )}
          {b.oc && (
            <section className="panel">
              <div className="titulo-panel"><h2>Orden de compra {b.oc.numero}</h2><button className="enlace" onClick={() => setHoja('oc')}>Cambiar</button></div>
              <p>{plata(b.oc.monto)}<span className="suave">, del {fechaCorta(b.oc.fecha)}</span></p>
              {dif !== 0 && <div className="alerta" style={{ marginTop: 10 }}>Es {plata(Math.abs(dif))} {dif > 0 ? 'más' : 'menos'} que el presupuesto. Se factura el importe de la orden de compra.</div>}
            </section>
          )}
          {factura && (
            <section className="panel">
              <h2>Factura</h2>
              <p>{factura.tipo} {factura.numero}<br /><span className="suave">{fechaCorta(factura.fecha)}, {plata(factura.monto)}</span></p>
              {factura.cae && <BotonImprimirFactura f={factura} />}
            </section>
          )}
          {organismo && <Adjuntos key={id} id={id} titulo="Orden de compra adjunta" pdf />}
          <button className="enlace rojo" style={{ justifySelf: 'center' }} onClick={() => setHoja('borrar')}><Trash2 />Borrar presupuesto</button>
        </div>
      </div>
      <div className="siguiente">
        {orden ? <>{!factura && !terminado && facturar('')}<button className={`btn ${factura || !terminado ? 'primario' : ''}`} onClick={() => ir('orden', orden.id)}>Ver la orden</button>{!factura && terminado && facturar('primario')}</>
          : <>{facturar('')}{organismo && !b.oc ? <button className="btn primario" onClick={() => setHoja('oc')}>Cargar orden de compra</button> : alTaller}</>}
      </div>
      <HojaCarpeta b={b} r={orden} abierta={hoja === 'carpeta'} cerrar={cerrar} />
      <HojaFacturar b={b} organismo={organismo} abierta={hoja === 'factura'} cerrar={cerrar} cargarOC={() => setHoja('oc')} />
      <HojaPrecio b={b} abierta={hoja === 'precio'} cerrar={cerrar} />
      <HojaOC b={b} abierta={hoja === 'oc'} cerrar={cerrar} />
      <Confirmar abierta={hoja === 'borrar'} cerrar={cerrar} titulo="¿Borrar este presupuesto?" texto={`Se borra para siempre.${orden ? ' La orden de trabajo no se toca.' : ''}`} boton="Borrar" accion={() => borrarPresupuesto(id)} exito="Presupuesto borrado" luego={() => reemplazar('presupuestos')} />
    </>
  );
}
