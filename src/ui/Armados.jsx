import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { guardarArmado, borrar } from '../nucleo/acciones';
import { itemsLimpios, num, plata, totalItems } from '../nucleo/reglas';
import { Boton, Campo, Hoja, Plata } from './piezas';
import EditorItems from './EditorItems';
import { avisar, hacer } from './avisos';

// Trabajos que se repiten (service, frenos): se cargan de un toque, con el precio de hoy.
export function ElegirArmado({ alElegir }) {
  const jobs = useDato('jobs'), inventory = useDato('inventory');
  if (!jobs.length) return null;
  const elegir = j => alElegir({
    items: (j.partsUsed || []).map(i => { const p = inventory.find(x => x.id === i.id); return { ...i, cost: p ? p.salePrice || p.cost || i.cost : i.cost }; }),
    laborCost: num(j.laborCost), description: j.description || j.name,
  });
  return (
    <div className="campo"><span className="etiqueta">Trabajos armados</span>
      <div className="opciones">{[...jobs].sort((a, b) => a.name.localeCompare(b.name, 'es')).map(j => <button type="button" key={j.id} onClick={() => { elegir(j); avisar(`Sumaste ${j.name}`); }}>{j.name}</button>)}</div>
    </div>
  );
}

export function HojaArmado({ j, abierta, cerrar }) {
  return <Hoja abierta={abierta} cerrar={cerrar} titulo={j?.id ? 'Trabajo armado' : 'Nuevo trabajo armado'} ancha><Form j={j || {}} cerrar={cerrar} /></Hoja>;
}
function Form({ j, cerrar }) {
  const [f, setF] = useState({ name: j.name || '', description: j.description || '', laborCost: j.laborCost || '' });
  const [items, setItems] = useState(j.partsUsed || []);
  const total = totalItems(items.map(i => ({ qty: num(i.qty), cost: num(i.cost) }))) + num(f.laborCost);
  const enviar = async e => {
    e.preventDefault();
    if (await hacer(() => guardarArmado({ ...(j.id ? { id: j.id } : {}), name: f.name.trim(), description: f.description.trim(), laborCost: num(f.laborCost), partsUsed: itemsLimpios(items) }), 'Trabajo armado guardado')) cerrar();
  };
  return (
    <form className="formulario" onSubmit={enviar}>
      <Campo etiqueta="Nombre"><input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} placeholder="Service de 10.000 km" required pattern=".*\S.*" autoFocus={!j.id} /></Campo>
      <Campo etiqueta="Qué incluye"><textarea value={f.description} onChange={e => setF({ ...f, description: e.target.value })} placeholder="Cambio de aceite y filtros, control general" /></Campo>
      <EditorItems items={items} cambiar={setItems} />
      <Campo etiqueta="Mano de obra"><Plata valor={f.laborCost} cambiar={laborCost => setF({ ...f, laborCost })} /></Campo>
      <button className="btn primario">Guardar, total {plata(total)}</button>
      {j.id && <Boton className="enlace rojo" alTocar={() => borrar('jobs', j.id)} exito="Trabajo armado borrado" luego={cerrar}><Trash2 />Borrar</Boton>}
    </form>
  );
}
