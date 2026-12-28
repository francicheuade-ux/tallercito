import { useState } from 'react';
import { useDato } from '../nucleo/almacen';
import { guardarJuntos, presupuestarOrden } from '../nucleo/acciones';
import { completar, guardable, precioDe, textoDeOrden, totalPrecio } from '../nucleo/precio';
import { num, plata } from '../nucleo/reglas';
import { vehiculoDe } from '../nucleo/proceso';
import EditorPrecio from './EditorPrecio';
import CambiarTambien from './CambiarTambien';
import { useDatosPrecio, useUnidos } from './usePrecio';
import { avisar, hacer } from './avisos';
import { Campo, Hoja } from './piezas';
import { ir } from './ruta';

// r: la orden. b: el presupuesto. nuevo: de la orden sale su presupuesto.
export default function HojaPrecio({ r, b, nuevo, ...p }) {
  return <Hoja {...p} titulo={nuevo ? 'Hacer presupuesto' : 'Poner precio'} ancha><Form r={r} b={b} nuevo={nuevo} cerrar={p.cerrar} /></Hoja>;
}
function Form({ r, b, nuevo, cerrar }) {
  const x = r || b, datos = useDatosPrecio(), jobs = useDato('jobs'), unidos = useUnidos({ r, b });
  const [p, setP] = useState(() => { const q = precioDe(x); return q.solo ? q : completar(q, x, datos); });
  const [texto, setTexto] = useState(() => (nuevo ? textoDeOrden(r, jobs) : ''));
  const [sumados, setSumados] = useState([]);
  const [tambien, setTambien] = useState(!!unidos && !unidos.motivo);
  const [ocupado, setOcupado] = useState(false);
  const antes = x.trabajos || [], total = totalPrecio(p);
  const sinPrecio = p.solo ? 0 : p.items.filter(i => i.name?.trim() && !num(i.cost)).length;
  const conTextos = t => sumados.reduce((d, a) => (d.includes(a.description) ? d : [d.trim(), a.description].filter(Boolean).join('\n')), t || '');
  const enviar = async e => {
    e.preventDefault();
    if (p.items.some(i => !i.name?.trim())) { avisar('Hay un repuesto sin nombre', 'error'); return; }
    const precio = guardable(p), extra = sumados.length ? { trabajos: [...new Set([...antes, ...sumados.map(a => a.id)])] } : {};
    const deOrden = o => {
      const suyas = o.tareas || [], mas = [...new Set(sumados.flatMap(a => a.tareas || []))].filter(t => !suyas.some(y => y.t === t)).map(t => ({ t, ok: false }));
      return sumados.length ? { ...extra, description: conTextos(o.description), tareas: [...suyas, ...mas] } : {};
    };
    const delPapel = o => (sumados.length ? { ...extra, description: conTextos(o.description) } : {});
    setOcupado(true);
    const ok = await hacer(async () => {
      if (nuevo) {
        if (sumados.length) await guardarJuntos({ r: { id: r.id, datos: deOrden(r) } });
        return presupuestarOrden(r.id, { ...precio, description: texto.trim() });
      }
      const orden = r || (tambien && unidos?.r), papel = b || (tambien && unidos?.b);
      await guardarJuntos({ r: orden && { id: orden.id, datos: { ...precio, ...deOrden(orden) } }, b: papel && { id: papel.id, datos: { ...precio, ...delPapel(papel) } } });
      return true;
    }, nuevo ? 'Presupuesto listo' : 'Precio guardado');
    setOcupado(false);
    if (!ok) return;
    cerrar();
    if (nuevo) ir('presupuesto', ok);
  };
  return (
    <form className="formulario" onSubmit={enviar}>
      {nuevo && <Campo etiqueta="Qué se le hace" ayuda="Es lo que lee el cliente. Viene de la orden y lo podés cambiar."><textarea value={texto} onChange={e => setTexto(e.target.value)} /></Campo>}
      <EditorPrecio p={p} cambiar={setP} x={x} vehiculo={vehiculoDe(x, datos.vehicles)} puestos={[...antes, ...sumados.map(a => a.id)]}
        alElegir={(a, q) => { setSumados(l => [...l, a]); setP(q); if (nuevo) setTexto(t => (t.includes(a.description) ? t : [t.trim(), a.description].filter(Boolean).join('\n'))); }} />
      {!nuevo && <CambiarTambien unidos={unidos} esOrden={!!r} valor={tambien} cambiar={setTambien} />}
      <button className="btn primario" disabled={ocupado}>{ocupado ? 'Guardando…' : `${nuevo ? 'Hacer el presupuesto' : 'Guardar'}${total ? `, ${plata(total)}` : ' sin precio'}`}</button>
      {sinPrecio > 0 && <p className="suave chica" style={{ textAlign: 'center' }}>{sinPrecio === 1 ? 'Falta 1 precio.' : `Faltan ${sinPrecio} precios.`} Podés guardarlo igual y ponerlo después.</p>}
    </form>
  );
}
