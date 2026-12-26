import { faltaResuelta } from '../nucleo/acciones';
import { hace } from '../nucleo/reglas';
import { Boton } from './piezas';

// Lo que los mecánicos pidieron y anotaron en la orden.
export default function DelTaller({ r }) {
  const faltan = r.faltan || [], anotado = r.anotado || [];
  if (!faltan.length && !anotado.length) return null;
  return (
    <section className="panel del-taller">
      {faltan.length > 0 && <><h2>Repuestos que faltan</h2>
        <ul>{faltan.map((x, i) => <li key={i} className={x.ok ? 'ok' : ''}><span><b>{x.t}</b><small>{x.quien}, {hace(x.fecha)}</small></span>{x.ok ? <small>Ya está</small> : <Boton className="btn chico" alTocar={() => faltaResuelta(r.id, i)} exito="Marcado: ya está">Ya está</Boton>}</li>)}</ul></>}
      {anotado.length > 0 && <><h2>Anotado en el taller</h2>
        <ul>{anotado.map((x, i) => <li key={i}><span><b>{x.t}</b><small>{x.quien}, {hace(x.fecha)}</small></span></li>)}</ul></>}
    </section>
  );
}
