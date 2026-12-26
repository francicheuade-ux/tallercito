import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ChevronLeft } from 'lucide-react';
import Antes from './Antes';
import DetalleOrden from './DetalleOrden';

const amplia = window.matchMedia('(min-width:1100px)');
const oir = f => { amplia.addEventListener('change', f); return () => amplia.removeEventListener('change', f); };

// La lista de órdenes y el detalle de la que se toca. En la compu (doble) van lado a lado; si no, el detalle ocupa el lugar de la lista.
// children: lo que acompaña a la lista. Recibe la lista y decide dónde va.
export default function Historial({ hechas, precios, alAbrir, doble, children }) {
  const [id, setId] = useState(''), ref = useRef(null), vino = useRef('');
  const juntos = useSyncExternalStore(oir, () => amplia.matches) && doble && hechas.length > 0;
  const r = hechas.find(x => x.id === id) || (juntos ? hechas[0] : null);
  useEffect(() => {
    if (juntos) return;
    if (id) { ref.current.querySelector('.volver-lista')?.focus({ preventScroll: true }); ref.current.scrollIntoView({ block: 'nearest' }); const h = ref.current.closest('.hoja'); if (h) h.scrollTop = 0; }
    else if (vino.current) ref.current.querySelector(`[data-orden="${CSS.escape(vino.current)}"]`)?.focus();
    vino.current = id;
  }, [id, juntos]);
  const lista = <Antes hechas={hechas} precios={precios} elegida={juntos ? r.id : ''} alElegir={setId} />;
  const detalle = r && <DetalleOrden key={r.id} r={r} precios={precios} alAbrir={alAbrir} />;
  return (
    <div ref={ref} className={juntos ? 'historial juntos' : 'historial'}>
      {(juntos || !r) && <div className="historial-lista">{children ? children(lista) : lista}</div>}
      {r && <div>{!juntos && <button type="button" className="enlace volver-lista" onClick={() => setId('')}><ChevronLeft />Historial</button>}{detalle}</div>}
    </div>
  );
}
