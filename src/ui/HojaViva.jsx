import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { HOJA_VACIA, cuerpoEditable } from '../nucleo/imprimir';

const ANCHO = 794, ALTO = 1123;

// La hoja del presupuesto a escala. Con mouse se escribe encima; con el dedo, tocar un texto lo abre grande.
export default function HojaViva({ b, empresa, d, alEscribir, alTocar }) {
  const caja = useRef(null), marco = useRef(null), funciones = useRef({});
  const [ancho, setAncho] = useState(0), [alto, setAlto] = useState(ALTO), [lista, setLista] = useState(false);
  const html = cuerpoEditable(b, empresa, d);
  useEffect(() => { funciones.current = { alEscribir, alTocar }; });

  useLayoutEffect(() => {
    const o = new ResizeObserver(([e]) => setAncho(e.contentRect.width));
    o.observe(caja.current);
    return () => o.disconnect();
  }, []);

  useEffect(() => {
    if (!lista) return;
    const doc = marco.current.contentDocument, dedo = matchMedia('(pointer:coarse),(max-width:959px)').matches;
    doc.body.innerHTML = html;
    const medir = () => setAlto(Math.max(ALTO, doc.body.scrollHeight));
    doc.querySelectorAll('[data-t]').forEach(n => {
      const k = n.dataset.t;
      n.setAttribute('aria-label', n.dataset.pista);
      if (dedo) {
        n.tabIndex = 0; n.setAttribute('role', 'button');
        n.onclick = () => funciones.current.alTocar(k);
        n.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); funciones.current.alTocar(k); } };
        return;
      }
      const antes = n.innerText;
      n.contentEditable = 'plaintext-only'; n.setAttribute('role', 'textbox'); n.setAttribute('aria-multiline', 'true');
      n.oninput = () => { if (!n.innerText.trim()) n.textContent = ''; medir(); };
      n.onkeydown = e => { if (e.key === 'Escape') { n.innerText = antes; n.blur(); } };
      n.onblur = () => { if (n.innerText !== antes) funciones.current.alEscribir(k, n.innerText); };
    });
    [...doc.images].forEach(i => { i.onload = medir; });
    medir();
  }, [html, lista]);

  const escala = Math.min(1, ancho / ANCHO);
  return (
    <div ref={caja} className="hoja-viva" style={{ height: alto * escala }}>
      <iframe ref={marco} title="Hoja del presupuesto" srcDoc={HOJA_VACIA} onLoad={() => setLista(true)} style={{ width: ANCHO, height: alto, transform: `scale(${escala})` }} />
    </div>
  );
}
