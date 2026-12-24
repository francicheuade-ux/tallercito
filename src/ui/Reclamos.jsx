import { BellOff, MessageCircle } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { anotarReclamo } from '../nucleo/acciones';
import { mensajeWhatsApp, plata, telefonoWhatsApp } from '../nucleo/reglas';
import { mensajeReclamo, sePuedeReclamar, textoAviso } from '../nucleo/seguimiento';
import { Boton } from './piezas';
import { ir } from './ruta';

// Un trabajo trabado: qué pasa y cómo moverlo sin salir de la lista.
export function FilaAviso({ o }) {
  const clients = useDato('clients');
  const tel = clients.find(c => c.id === o.x.clientId)?.phone || o.x.clientPhone;
  return (
    <div className="aviso-fila">
      <button className="fila" onClick={() => ir(...o.ruta)}>
        <span className="medio"><span className="t">{textoAviso(o)}</span><span className="d">{[o.x.vehicle, o.x.dependencia || o.x.clientName].filter(Boolean).join(', ')}</span></span>
        <span className="fin">{plata(o.monto)}</span>
      </button>
      {sePuedeReclamar(o) && (
        <div className="botones">
          {telefonoWhatsApp(tel) && <a className="btn chico" href={mensajeWhatsApp(tel, mensajeReclamo(o))} target="_blank" rel="noreferrer"><MessageCircle />Reclamar</a>}
          <Boton className="btn chico" alTocar={() => anotarReclamo(o)} exito="Anotado. Te aviso de nuevo en una semana"><BellOff />Ya reclamé</Boton>
        </div>
      )}
    </div>
  );
}
