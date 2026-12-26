import { useState } from 'react';
import { Bluetooth } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { conectarImpresora, descartar, elegirFuerza, pedirImpresion, probarFuerzas, reintentar, soltarImpresora, trabajos, useEquipo, useImpresora } from '../nucleo/equipo';
import { PRUEBAS, hayBluetooth } from '../nucleo/gatito';
import { avisar } from './avisos';
import { Boton, Estado, Pestanas } from './piezas';

const DICE = { '': 'Todavía no hay un equipo conectado a la impresora.', apagado: 'El equipo de la impresora está apagado o tiene la app cerrada.', 'sin impresora': 'El equipo está prendido, pero la impresora no. Prendela.', listo: 'Lista. Imprimí desde cualquier teléfono.' };

// En Ajustes: deja esta compu o este Android a cargo de la impresora de etiquetas.
export default function PanelImpresora() {
  const lista = useDato('impresiones'), equipo = useEquipo(lista), i = useImpresora();
  const [probada, setProbada] = useState(false);
  const fallidas = trabajos(lista).filter(x => x.estado === 'error');
  const conectar = async () => {
    try { await conectarImpresora(); avisar('Impresora conectada'); } catch (e) { if (e.name !== 'NotFoundError') { console.error(e); avisar(e.message, 'error'); } }
  };
  return (
    <section className="panel">
      <div className="titulo-panel"><h2>Impresora de etiquetas</h2>{equipo === 'listo' && <Estado tipo="listo">Lista</Estado>}</div>
      {i.conexion === 'no' ? (
        <>
          <p className="suave" style={{ marginBottom: 12 }}>{DICE[equipo]}</p>
          {i.error && <div className="alerta" style={{ marginBottom: 12 }}>{i.error}</div>}
          {hayBluetooth() ? <><Boton className="btn" alTocar={conectar}><Bluetooth />Conectar la impresora a este equipo</Boton><p className="suave chica" style={{ marginTop: 10 }}>Prendé la impresora y elegila de la lista. Aparece con el nombre del modelo, por ejemplo MX11.</p></>
            : <p className="suave chica">Para conectarla, abrí la app con Chrome en una compu o en un Android. El iPhone no deja usar Bluetooth desde una página.</p>}
        </>
      ) : (
        <>
          <p className="suave" style={{ marginBottom: 12 }}>{i.conexion === 'si' ? `${i.nombre} está conectada. Dejá este equipo prendido y la app abierta.` : i.conexion === 'conectando' ? 'Conectando con la impresora…' : 'Se cortó la conexión. Prendé la impresora: se conecta sola.'}</p>
          {i.error && <div className="alerta" style={{ marginBottom: 12 }}>{i.error}</div>}
          <p className="chica" style={{ marginBottom: 6, fontWeight: 530 }}>Qué tan oscura sale</p>
          <Pestanas etiqueta="Qué tan oscura sale" valor={i.fuerza} cambiar={elegirFuerza} opciones={[{ id: 'suave', titulo: 'Suave' }, { id: 'normal', titulo: 'Normal' }, { id: 'fuerte', titulo: 'Fuerte' }, ...(PRUEBAS[i.fuerza] ? [{ id: i.fuerza, titulo: `Prueba ${i.fuerza}` }] : [])]} />
          {probada && <div style={{ marginTop: 14 }}><p className="chica" style={{ marginBottom: 6, fontWeight: 530 }}>¿Cuál salió mejor? Queda elegida para todas las etiquetas.</p>
            <div className="botones">{Object.keys(PRUEBAS).map(l => <button key={l} type="button" className="btn chico" aria-pressed={i.fuerza === l} onClick={() => { elegirFuerza(l); setProbada(false); avisar(`Listo, queda la ${l}`); }}>{l}</button>)}</div></div>}
          <div className="botones" style={{ marginTop: 12 }}>
            <Boton className="btn" alTocar={() => pedirImpresion([{ etiqueta: 'TM-00000', nombre: 'Etiqueta de prueba', lugar: 'Estante 1', n: 1 }])} exito="Mandada a imprimir">Imprimir una prueba</Boton>
            <Boton className="btn" alTocar={async () => { try { await probarFuerzas(); setProbada(true); } catch (e) { console.error(e); avisar(e.message, 'error'); } }}>Comparar oscuridades</Boton>
            <button className="btn" onClick={soltarImpresora}>Desconectar</button>
          </div>
        </>
      )}
      {fallidas.length > 0 && <div className="lista" style={{ marginTop: 12 }}>{fallidas.map(x => <div className="fila" key={x.id}><span className="medio"><span className="t">{x.items.length === 1 ? x.items[0].nombre : `${x.items.length} repuestos`}</span><span className="d">{x.error}</span></span><Boton className="btn chico" alTocar={() => reintentar(x.id)}>Reintentar</Boton><Boton className="btn chico" alTocar={() => descartar(x.id)}>Quitar</Boton></div>)}</div>}
    </section>
  );
}
