import { useEffect, useRef, useState } from 'react';
import { Bluetooth, Cable } from 'lucide-react';
import { conectarBle, conectarSerie, hayConexion, leerAuto } from '../nucleo/elm327';
import { explicar } from '../nucleo/diagnostico';
import { Hoja } from './piezas';

export default function HojaLector({ abierta, cerrar, alLeer }) {
  return <Hoja abierta={abierta} cerrar={cerrar} titulo="Leer con el adaptador">{hayConexion() ? <Lector alLeer={alLeer} cerrar={cerrar} /> : (
    <div className="formulario"><p>Este navegador no deja conectarse a un adaptador. En iPhone todavía no se puede desde ninguna app web.</p><p className="suave">Usá Chrome en un Android o en la compu. También podés anotar los códigos a mano.</p></div>
  )}</Hoja>;
}

function Lector({ alLeer, cerrar }) {
  const [paso, setPaso] = useState('');
  const [error, setError] = useState('');
  const [res, setRes] = useState(null);
  const canal = useRef(null), vivo = useRef(true);
  // Al cerrar la hoja se suelta el adaptador.
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; canal.current?.cerrar(); }; }, []);
  const leer = async conectar => {
    setError(''); setRes(null); setPaso('Elegí el adaptador en la lista del navegador…');
    try {
      const c = canal.current = await conectar();
      if (!vivo.current) { c.cerrar(); return; }
      const x = await leerAuto(c, t => vivo.current && setPaso(t));
      if (vivo.current) setRes(x);
    } catch (e) {
      console.error(e);
      if (vivo.current && e.name !== 'NotFoundError') setError(e.name === 'Error' ? e.message : 'No se pudo conectar. Fijate que el adaptador esté emparejado y que no lo use otra app.');
    } finally {
      await canal.current?.cerrar(); canal.current = null;
      if (vivo.current) setPaso('');
    }
  };
  const lista = (t, l) => l.length > 0 && <div><h3 className="grupo-titulo">{t}</h3><div className="lista bordeada">{l.map(c => <div className="fila" key={c}><span className="codigo">{c}</span><span className="medio"><span className="t">{explicar(c).titulo}</span></span></div>)}</div></div>;
  if (paso) return <p role="status" className="leyendo">{paso}</p>;
  if (res) {
    const todos = [...res.confirmados, ...res.pendientes];
    return (
      <div className="formulario">
        {!todos.length && <p><b>No hay códigos guardados.</b></p>}
        {lista('Confirmados', res.confirmados)}{lista('Pendientes, todavía sin confirmar', res.pendientes)}
        {res.tension && <p className="suave">Batería: {String(res.tension).replace('.', ',')} V</p>}
        {todos.length > 0 && alLeer && <button className="btn primario" onClick={async () => { if (await alLeer(todos)) cerrar(); }}>Anotar en la orden</button>}
        <button className="btn" onClick={() => setRes(null)}>Leer de nuevo</button>
      </div>
    );
  }
  return (
    <div className="formulario">
      <ol className="medir"><li>Enchufá el adaptador en la ficha OBD2.</li><li>Poné el contacto.</li><li>Si es Bluetooth común, emparejalo antes en los ajustes del teléfono o la compu.</li></ol>
      {error && <div className="alerta mal" role="alert">{error}</div>}
      {'serial' in navigator && <button className="btn primario" onClick={() => leer(conectarSerie)}><Cable />Bluetooth común o USB</button>}
      {'bluetooth' in navigator && <button className="btn" onClick={() => leer(conectarBle)}><Bluetooth />Bluetooth de bajo consumo (BLE)</button>}
      <p className="suave chica">Sirve con adaptadores ELM327. Solo lee: no borra códigos ni cambia nada en el auto. Los que se conectan por Wi-Fi no funcionan.</p>
    </div>
  );
}
