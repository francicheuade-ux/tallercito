import { useState } from 'react';
import { Plus, Sparkles } from 'lucide-react';
import { completar, conTotal, faltantes, pedidos, precioConocido, sumaDe, totalPrecio, vezAnterior } from '../nucleo/precio';
import { fechaCorta, juntar, num, plata, totalDe } from '../nucleo/reglas';
import { ElegirArmado } from './Armados';
import EditorItems from './EditorItems';
import { Campo, Pestanas, Plata } from './piezas';
import { useDatosPrecio } from './usePrecio';

const conPuntos = n => (n ? (Math.round(n * 100) / 100).toLocaleString('es-AR') : '');

// Ponerle precio a lo que ya está anotado: un total por todo, o cosa por cosa.
// x: la orden o el presupuesto, para saber qué auto y qué trabajo es.
export default function EditorPrecio({ p, cambiar, x, vehiculo, puestos, alElegir }) {
  const datos = useDatosPrecio();
  const [escrito, setEscrito] = useState(null); // el total, mientras se escribe
  const suma = sumaDe(p), antes = vezAnterior(x, datos), faltan = p.solo ? 0 : faltantes(p, datos), pedido = pedidos(x, p.items);
  const repuestos = sumaDe({ ...p, mano: 0 }), corto = escrito !== null && !p.solo && num(escrito) < repuestos;
  const modo = m => {
    setEscrito(null);
    if (m === 'solo') cambiar({ ...p, solo: true, fijo: num(p.fijo) ? p.fijo : suma ? String(Math.round(suma)) : '' });
    // El total que ya estaba puesto se respeta: lo que no es repuesto queda como mano de obra.
    else { const q = completar({ ...p, solo: false }, x, datos); cambiar((num(p.fijo) && conTotal(q, num(p.fijo))) || q); }
  };
  const total = v => {
    if (p.solo) { cambiar({ ...p, fijo: v }); return; }
    setEscrito(v);
    const q = conTotal(p, num(v));
    if (q) cambiar(q);
  };
  // Lo que se agrega ya entra con el precio conocido.
  const items = l => cambiar({ ...p, items: p.solo ? l : l.map(i => (p.items.includes(i) || num(i.cost) || !i.name?.trim() || p.items.some(y => y.name === i.name) ? i : { ...i, ...precioConocido(i, datos) })) });
  return (
    <div className="editor-precio">
      <Pestanas etiqueta="Cómo poner el precio" valor={p.solo ? 'solo' : 'cosa'} cambiar={modo} opciones={[{ id: 'solo', titulo: 'Un solo precio' }, { id: 'cosa', titulo: 'Cosa por cosa' }]} />
      <EditorItems items={p.items} cambiar={items} sinPrecio={p.solo} />
      {pedido.length > 0 && <div className="campo"><span className="etiqueta">Pedidos en la orden</span><div className="opciones">{pedido.map(t => <button type="button" key={t} onClick={() => items([...p.items, { name: t, qty: 1, cost: '' }])}><Plus />{t}</button>)}</div></div>}
      {!p.solo && <Campo etiqueta="Mano de obra" ayuda={p.notaMano}><Plata valor={p.mano} cambiar={mano => cambiar({ ...p, mano, notaMano: '' })} /></Campo>}
      {faltan > 0 && <button type="button" className="btn gris" onClick={() => cambiar(completar(p, x, datos))}><Sparkles />{faltan === 1 ? 'Completar 1 precio que ya sé' : `Completar ${faltan} precios que ya sé`}</button>}
      <details className="mas-trabajos" open={!p.items.length && !totalPrecio(p) || undefined}><summary>Sumar un trabajo armado</summary>
        <ElegirArmado vehiculo={vehiculo} puestos={puestos} alElegir={a => alElegir(a, { ...p, items: juntar(p.items, a.items), mano: String(num(p.mano) + a.laborCost || ''), ...(p.solo && num(p.fijo) ? {} : { solo: p.solo && !a.laborCost && !a.items.some(i => num(i.cost)) }) })} />
      </details>
      <Campo etiqueta="Total" className="total-precio" error={corto ? `Los repuestos solos ya suman ${plata(repuestos)}` : ''}
        ayuda={p.solo ? 'En la hoja sale lo que se hizo y un único importe.' : 'Si lo cambiás, la diferencia va a la mano de obra.'}>
        <Plata valor={p.solo ? p.fijo : escrito ?? conPuntos(suma)} cambiar={total} onBlur={() => setEscrito(null)} placeholder={p.solo && suma ? conPuntos(suma) : ''} />
      </Campo>
      {p.solo && !num(p.fijo) && antes && <button type="button" className="btn gris" onClick={() => cambiar({ ...p, fijo: String(Math.round(totalDe(antes))) })}>Poner {plata(totalDe(antes))}, lo que cobraste el {fechaCorta(antes.createdAt || antes.date)}</button>}
    </div>
  );
}
