import { estadoDe, fechaCorta, plata, totalACobrar } from '../nucleo/reglas';
import { queSeHizo } from '../nucleo/proceso';

// Qué se le hizo a un auto, lo último primero. Sin alAbrir es solo para leer.
export default function Antes({ hechas, tope = 3, precios, alAbrir }) {
  return (
    <ul className="antes">{hechas.slice(0, tope).map(r => {
      const { titulo, detalle } = queSeHizo(r), km = Number(String(r.km || '').replace(/\D/g, ''));
      const cuerpo = <><span className="cuando">{[`Entró el ${fechaCorta(r.date)}`, ['pendiente', 'en_proceso'].includes(estadoDe(r).id) && 'sin terminar', km > 0 && `${km.toLocaleString('es-AR')} km`, precios && totalACobrar(r) > 0 && plata(totalACobrar(r))].filter(Boolean).join(', ')}</span><b>{titulo}</b>{detalle && <span>{detalle}</span>}</>;
      return <li key={r.id}>{alAbrir ? <button type="button" onClick={() => alAbrir(r)}>{cuerpo}</button> : <div>{cuerpo}</div>}</li>;
    })}</ul>
  );
}
