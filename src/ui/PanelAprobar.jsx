import { useEffect, useState } from 'react';
import { CircleCheck, CircleX, Copy, Link2, MessageCircle } from 'lucide-react';
import { leerFotos, useDato } from '../nucleo/almacen';
import { mandarAAprobar } from '../nucleo/acciones';
import { cambioDesde, datosCliente, linkDe, mensajeAprobar, ultimaDe } from '../nucleo/aprobacion';
import { hace, mensajeWhatsApp, plata, telefonoWhatsApp } from '../nucleo/reglas';
import Adjuntos from './Adjuntos';
import { hacer } from './avisos';
import { Boton } from './piezas';

// Lo que contestó el cliente, en una caja.
export function Respuesta({ a }) {
  const si = a.respuesta === 'si';
  return (
    <div className={`respuesta ${si ? 'si' : 'no'}`}>
      {si ? <CircleCheck /> : <CircleX />}
      <div><strong>{si ? `${a.nombre} aprobó ${plata(a.total)}` : 'Por ahora no lo quiere hacer'}</strong><p>{hace(a.fecha)}{a.mensaje && `. «${a.mensaje}»`}</p></div>
    </div>
  );
}

// Mandarle el presupuesto a un particular para que lo apruebe desde el teléfono.
export default function PanelAprobar({ b, empresa, tel }) {
  const a = ultimaDe(b, useDato('aprobaciones'));
  const [fotos, setFotos] = useState(null);
  const cargar = () => leerFotos(b.id).then(l => setFotos(l.filter(f => f.data?.startsWith('data:image/')).map(f => f.id))).catch(() => setFotos([]));
  useEffect(() => { cargar(); }, [b.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const datos = fotos && JSON.stringify(datosCliente(b, empresa, fotos));
  const cambio = !!a && !!datos && cambioDesde(a.datos, datos, b);
  const vigente = a && !cambio && !a.respuesta;
  return (
    <>
      <section className="panel">
        <h2>Aprobación del cliente</h2>
        {a?.respuesta && <Respuesta a={a} />}
        {cambio && <div className="alerta" style={{ marginBottom: 12 }}>{a.respuesta === 'si' ? 'Cambiaste el presupuesto después de que lo aprobó.' : 'Cambiaste el presupuesto después de mandarlo.'} Prepará un link nuevo para que vea el actual.</div>}
        {vigente ? (
          <>
            <p className="suave" style={{ marginBottom: 12 }}>El link está listo. Cuando conteste, te aparece en Hoy.</p>
            <div className="botones">
              {telefonoWhatsApp(tel) && <a className="btn primario" href={mensajeWhatsApp(tel, mensajeAprobar(b, a, empresa))} target="_blank" rel="noreferrer"><MessageCircle />Mandar por WhatsApp</a>}
              <button className="btn" onClick={() => hacer(() => navigator.clipboard.writeText(linkDe(a)), 'Link copiado')}><Copy />Copiar link</button>
            </div>
            {!telefonoWhatsApp(tel) && <p className="suave chica" style={{ marginTop: 10 }}>El cliente no tiene teléfono cargado. Copiá el link y mandáselo vos.</p>}
          </>
        ) : (!a || cambio) && (
          <>
            {!a && <p className="suave" style={{ marginBottom: 12 }}>Tu cliente abre un link, ve este presupuesto y lo aprueba con su nombre.</p>}
            <Boton className="btn" disabled={!datos || !JSON.parse(datos).total || undefined} alTocar={() => mandarAAprobar(b, datos)} exito="Link listo para mandar"><Link2 />{a ? 'Preparar link nuevo' : 'Preparar el link'}</Boton>
            {datos && !JSON.parse(datos).total && <p className="suave chica" style={{ marginTop: 10 }}>Primero poné los precios.</p>}
          </>
        )}
      </section>
      <Adjuntos key={b.id} id={b.id} titulo="Fotos que ve el cliente" alCambiar={cargar} />
    </>
  );
}
