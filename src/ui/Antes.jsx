import { ChevronRight } from 'lucide-react';
import { estadoDe, fechaCorta, plata, totalACobrar } from '../nucleo/reglas';
import { kmDe, queSeHizo } from '../nucleo/proceso';

// Las órdenes de un auto, la última primero. Tocar una muestra su detalle.
export default function Antes({ hechas, precios, elegida, alElegir }) {
  return (
    <ul className="antes">{hechas.map(r => {
      const { titulo, detalle } = queSeHizo(r), total = totalACobrar(r);
      const cuando = [fechaCorta(r.date), ['pendiente', 'en_proceso'].includes(estadoDe(r).id) && 'sin terminar', kmDe(r), r.historico && 'programa anterior', precios && total > 0 && plata(total).replace(' ', '\u00a0')];
      return <li key={r.id}><button type="button" data-orden={r.id} aria-current={elegida === r.id || undefined} onClick={() => alElegir(r.id)}><span><span className="cuando">{cuando.filter(Boolean).join(', ')}</span><b className="recorte-2">{titulo}</b>{detalle && <span className="recorte-2">{detalle}</span>}</span><ChevronRight aria-hidden /></button></li>;
    })}</ul>
  );
}
