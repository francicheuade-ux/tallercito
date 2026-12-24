import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { guardarArmado, borrar } from '../nucleo/acciones';
import { buscar, fechaCorta, itemsLimpios, num, plata, totalDe, totalItems } from '../nucleo/reglas';
import { BASES, cargarTrabajo, desdeBase, desdeOrden, paraArmar } from '../nucleo/trabajos';
import { Boton, Campo, Hoja, Plata } from './piezas';
import EditorItems from './EditorItems';
import { avisar, hacer } from './avisos';

const totalCarga = c => totalItems(c.items.map(i => ({ qty: num(i.qty), cost: num(i.cost) }))) + c.laborCost;
const porNombre = (a, b) => a.name.localeCompare(b.name, 'es');

// Trabajos que se repiten: de un toque suman repuestos, tareas, mano de obra y el precio de hoy.
export function ElegirArmado({ alElegir, vehiculo, puestos = [] }) {
  const jobs = useDato('jobs'), inventory = useDato('inventory'), repairs = useDato('repairs'), budgets = useDato('budgets'), vehicles = useDato('vehicles');
  const datos = { inventory, repairs, budgets, vehicles }, modelo = vehiculo?.model?.trim();
  // Primero los que nombran este modelo.
  const suyo = j => !!modelo && buscar(modelo, j.name);
  const lista = [...[...jobs].sort((a, b) => suyo(b) - suyo(a) || porNombre(a, b)), ...BASES.filter(b => !jobs.some(j => j.base === b.id))]
    .map(t => ({ t, c: cargarTrabajo(t, vehiculo, datos) }));
  const elegir = ({ t, c }) => {
    if (puestos.includes(c.id)) { avisar(`${t.name} ya está cargado`); return; }
    alElegir(c);
    avisar(c.antes ? `${t.name}: con lo que cobraste el ${fechaCorta(c.antes.createdAt || c.antes.date)}` : totalCarga(c) ? `Sumaste ${t.name}` : `${t.name}: falta ponerle precio`);
  };
  return (
    <div className="campo"><span className="etiqueta">Trabajos armados</span>
      <div className="opciones armados">{lista.map(x => <button type="button" key={x.t.id} aria-pressed={puestos.includes(x.c.id)} onClick={() => elegir(x)}>{x.t.name}{totalCarga(x.c) > 0 && <small>{plata(totalCarga(x.c))}</small>}</button>)}</div>
    </div>
  );
}

// Los propios, los que ya vienen listos y los que se pueden sacar de órdenes viejas.
export function ListaArmados({ abrir, q = '' }) {
  const jobs = useDato('jobs'), repairs = useDato('repairs'), inventory = useDato('inventory');
  const hoy = j => totalCarga(cargarTrabajo(j, null, { inventory }));
  const coincide = x => buscar(q, x.name, x.description);
  const propios = jobs.filter(coincide).sort(porNombre), bases = BASES.filter(b => !jobs.some(j => j.base === b.id) && coincide(b)), viejas = paraArmar(repairs, jobs).filter(r => buscar(q, r.description, r.vehicle));
  return (
    <div className="pila">
      {propios.length > 0 && <section className="panel"><div className="titulo-panel"><h2>Los tuyos</h2></div><div className="lista">{propios.map(j => <Fila key={j.id} t={j.name} d={(j.partsUsed || []).map(i => i.name).join(', ')} fin={hoy(j) ? plata(hoy(j)) : 'Sin precio'} abrir={() => abrir(j)} />)}</div></section>}
      {viejas.length > 0 && <section className="panel"><div className="titulo-panel"><h2>Sacalos de lo que ya hiciste</h2></div><p className="suave chica nota-panel">Tocá una orden para guardarla como trabajo armado, con sus repuestos y su precio.</p><div className="lista">{viejas.map(r => <Fila key={r.id} t={r.description} d={[r.vehicle, fechaCorta(r.date)].filter(Boolean).join(', ')} fin={plata(totalDe(r))} abrir={() => abrir(desdeOrden(r))} />)}</div></section>}
      {bases.length > 0 && <section className="panel"><div className="titulo-panel"><h2>Listos para usar</h2></div><p className="suave chica nota-panel">Ya aparecen en presupuestos y órdenes. Tocá uno para ponerle tu precio fijo.</p><div className="lista">{bases.map(b => <Fila key={b.id} t={b.name} d={b.items.join(', ')} fin={<Plus />} abrir={() => abrir(desdeBase(b))} />)}</div></section>}
      {!propios.length && !viejas.length && !bases.length && <p className="suave">Ningún trabajo coincide.</p>}
    </div>
  );
}
const Fila = ({ t, d, fin, abrir }) => <button className="fila" onClick={abrir}><span className="medio"><span className="t recorte-2">{t}</span><span className="d recorte-2">{d}</span></span><span className="fin">{fin}</span></button>;

export function HojaArmado({ j, abierta, cerrar }) {
  return <Hoja abierta={abierta} cerrar={cerrar} titulo={j?.id ? 'Trabajo armado' : 'Nuevo trabajo armado'} ancha><Form j={j || {}} cerrar={cerrar} /></Hoja>;
}
function Form({ j, cerrar }) {
  const [f, setF] = useState({ name: j.name || '', description: j.description || '', laborCost: j.laborCost || '', tareas: (j.tareas || []).join('\n') });
  const [items, setItems] = useState(j.partsUsed || []);
  const total = totalItems(items.map(i => ({ qty: num(i.qty), cost: num(i.cost) }))) + num(f.laborCost);
  const enviar = async e => {
    e.preventDefault();
    const datos = { name: f.name.trim(), description: f.description.trim(), laborCost: num(f.laborCost), partsUsed: itemsLimpios(items), tareas: f.tareas.split('\n').map(t => t.trim()).filter(Boolean) };
    if (await hacer(() => guardarArmado({ ...(j.id ? { id: j.id } : {}), ...(j.base ? { base: j.base } : {}), ...(j.deOrden ? { deOrden: j.deOrden } : {}), ...datos }), 'Trabajo armado guardado')) cerrar();
  };
  return (
    <form className="formulario" onSubmit={enviar}>
      <Campo etiqueta="Nombre"><input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} placeholder="Service Hilux" required pattern=".*\S.*" autoFocus={!j.name} /></Campo>
      <Campo etiqueta="Qué incluye"><textarea value={f.description} onChange={e => setF({ ...f, description: e.target.value })} placeholder="Cambio de aceite y filtros, control general" /></Campo>
      <EditorItems items={items} cambiar={setItems} />
      <Campo etiqueta="Mano de obra"><Plata valor={f.laborCost} cambiar={laborCost => setF({ ...f, laborCost })} /></Campo>
      <Campo etiqueta="Tareas para el mecánico" ayuda="Una por renglón. Aparecen para tildar en la orden."><textarea value={f.tareas} onChange={e => setF({ ...f, tareas: e.target.value })} /></Campo>
      <button className="btn primario">Guardar, total {plata(total)}</button>
      {j.id && <Boton className="enlace rojo" alTocar={() => borrar('jobs', j.id)} exito="Trabajo armado borrado" luego={cerrar}><Trash2 />Borrar</Boton>}
    </form>
  );
}
