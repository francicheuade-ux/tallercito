import { useState } from 'react';
import { useDato } from '../nucleo/almacen';
import { pasarATaller } from '../nucleo/acciones';
import { plata, totalDe } from '../nucleo/reglas';
import { HojaFactura } from './HojasOrden';
import { Boton, Hoja, Pestanas } from './piezas';

// Facturar desde el presupuesto. La factura vive en la orden de trabajo: si todavía no hay, se abre acá mismo.
export default function HojaFacturar({ b, organismo, abierta, cerrar, cargarOC }) {
  const orden = useDato('repairs').find(r => r.id === b.repairId);
  if (orden) return <HojaFactura r={orden} abierta={abierta} cerrar={cerrar} />;
  return <Hoja abierta={abierta} cerrar={cerrar} titulo="Factura"><SinOrden b={b} organismo={organismo} cargarOC={cargarOC} /></Hoja>;
}

function SinOrden({ b, organismo, cargarOC }) {
  const [queda, setQueda] = useState('listo'), total = b.oc?.monto || totalDe(b);
  if (!total) return <p>Este presupuesto no tiene precio. Tocá Editar y cargalo antes de facturar.</p>;
  return (
    <div className="formulario">
      {organismo && !b.oc && <div className="alerta"><span>Todavía no cargaste la orden de compra. Si la tenés, cargala primero así la factura sale con su número. <button type="button" className="enlace" style={{ minHeight: 0 }} onClick={cargarOC}>Cargar orden de compra</button></span></div>}
      <div className="renglones">
        <div><span>Cliente</span><span>{b.clientName}</span></div>
        <div className="total"><span>A facturar</span><span>{plata(total)}</span></div>
      </div>
      <div className="campo"><span className="etiqueta">¿Cómo está el auto?</span><Pestanas etiqueta="Cómo está el auto" valor={queda} cambiar={setQueda} opciones={[{ id: 'pendiente', titulo: 'Sin empezar' }, { id: 'listo', titulo: 'Ya está listo' }, { id: 'entregado', titulo: 'Ya se fue' }]} /></div>
      <p className="suave chica">Al seguir se abre la orden de trabajo, que guarda la factura y los cobros. Los repuestos se descuentan del stock.</p>
      <Boton className="btn primario" alTocar={() => pasarATaller(b, queda)} exito="Orden abierta">Seguir con la factura</Boton>
    </div>
  );
}
