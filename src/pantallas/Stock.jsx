import { useState } from 'react';
import { Plus, Package, QrCode, MessageCircle, Copy, Wrench } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { bajo, buscar, num, plata, totalDe, mensajeWhatsApp, telefonoWhatsApp } from '../nucleo/reglas';
import { Cabecera, Buscador, Pestanas, Vacio } from '../ui/piezas';
import Tabla from '../ui/Tabla';
import { guardarProducto } from '../nucleo/acciones';
import { hacer, avisar } from '../ui/avisos';
import { HojaArmado } from '../ui/Armados';
import { cuantoPedir, mensajePedido } from '../nucleo/proceso';
import { Contador } from '../ui/piezas';
import HojaEtiquetas from '../ui/HojaEtiquetas';
import { ir, useCompu } from '../ui/ruta';

export default function Stock() {
  const inventory = useDato('inventory');
  const categories = useDato('categories');
  const [q, setQ] = useState('');
  const compu = useCompu();
  const [vista, setVista] = useState('todos');
  const [cat, setCat] = useState('');
  const jobs = useDato('jobs');
  const [armado, setArmado] = useState(null);
  const [etiquetas, setEtiquetas] = useState(null);
  const categoria = p => categories.find(c => c.id === p.categoryId)?.name;
  const lista = inventory.filter(p => (q || vista === 'todos' || bajo(p)) && (!cat || p.categoryId === cat) && buscar(q, p.name, p.sku, p.barcode, p.etiqueta, p.location, p.supplier, p.description, categoria(p)))
    .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'es'));
  const valor = inventory.reduce((s, p) => s + Math.max(0, Number(p.quantity) || 0) * (Number(p.cost) || 0), 0);
  return (
    <div className="angosta">
      <Cabecera titulo="Stock" detalle={`${inventory.length} repuestos, ${plata(valor)} a costo`}>{vista !== 'armados' && lista.length > 0 && <button className="btn" aria-label="Imprimir etiquetas" onClick={() => setEtiquetas(lista.map(p => ({ id: p.id, n: 1 })))}><QrCode />{compu && 'Etiquetas'}</button>}<button className="btn primario" onClick={() => (vista === 'armados' ? setArmado({}) : ir('producto', 'nuevo'))}><Plus />Nuevo</button></Cabecera>
      <Buscador valor={q} cambiar={setQ} placeholder="Nombre, código, estante o proveedor" />
      <Pestanas etiqueta="Ver" valor={vista} cambiar={setVista} opciones={[{ id: 'todos', titulo: 'Todos' }, { id: 'reponer', titulo: 'Para reponer', cuenta: inventory.filter(bajo).length }, { id: 'armados', titulo: 'Trabajos armados' }]} />
      <HojaEtiquetas pedido={etiquetas} cerrar={() => setEtiquetas(null)} />
      <HojaArmado j={armado} abierta={!!armado} cerrar={() => setArmado(null)} />
      {vista === 'reponer' && !q && !cat && lista.length > 0 ? <Pedidos lista={lista} /> : vista === 'armados' && !q ? <ListaArmados jobs={jobs} abrir={setArmado} /> : <>
      {categories.length > 0 && <div className="campo" style={{ marginBottom: 14 }}><select value={cat} onChange={e => setCat(e.target.value)} aria-label="Categoría"><option value="">Todas las categorías</option>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>}
      {!lista.length ? <Vacio icono={Package} titulo={q || cat ? 'Ningún repuesto coincide' : vista === 'reponer' ? 'No falta reponer nada' : 'Todavía no cargaste repuestos'} /> : compu ? (
        <Tabla filas={lista} abrir={p => ['producto', p.id]} columnas={[
          { id: 'c', t: 'Hay', ver: p => <span className={`cantidad ${bajo(p) ? 'rojo' : ''}`} title={bajo(p) ? 'Para reponer' : ''}>{p.quantity || 0}</span>, valor: p => Number(p.quantity) || 0 },
          { id: 'n', t: 'Repuesto', ver: p => <><b>{p.name}</b>{p.location && <span className="d">{p.location}</span>}</>, valor: p => p.name },
          { id: 'k', t: 'Categoría', ver: categoria, valor: p => categoria(p) || '', extra: true },
          { id: 's', t: 'Proveedor', ver: p => p.supplier, valor: p => p.supplier || '', extra: true },
          { id: 'co', t: 'Costo', ver: p => <CeldaPrecio key={p.cost} p={p} campo="cost" nombre="Costo" />, valor: p => Number(p.cost) || 0, num: true },
          { id: 'v', t: 'Venta', ver: p => <CeldaPrecio key={p.salePrice} p={p} campo="salePrice" nombre="Precio de venta" />, valor: p => Number(p.salePrice) || 0, num: true },
          { id: 'm', t: 'Ganancia', ver: p => (margen(p) === null ? '' : `${margen(p)}%`), valor: p => margen(p) ?? -999, num: true, extra: true }]} />
      ) : (
        <div className="lista">{lista.map(p => (
          <button className="fila" key={p.id} onClick={() => ir('producto', p.id)}>
            <span className={`ico ${bajo(p) ? 'rojo' : ''}`} aria-label={`Quedan ${p.quantity || 0}`}>{p.quantity || 0}</span>
            <span className="medio"><span className="t">{p.name}</span><span className="d">{[p.location, categoria(p), bajo(p) && 'reponer'].filter(Boolean).join(', ')}</span></span>
            <span className="fin">{Number(p.salePrice) > 0 ? plata(p.salePrice) : <span className="d">Sin precio</span>}</span>
          </button>))}</div>
      )}</>}
    </div>
  );
}

function ListaArmados({ jobs, abrir }) {
  if (!jobs.length) return <Vacio icono={Wrench} titulo="Armá los trabajos que más hacés">Un service con su filtro, su aceite y su mano de obra. Después lo cargás a un presupuesto o a una orden de un toque.<br /><button className="btn" style={{ marginTop: 12 }} onClick={() => abrir({})}>Armar el primero</button></Vacio>;
  return <div className="lista">{[...jobs].sort((a, b) => a.name.localeCompare(b.name, 'es')).map(j => <button className="fila" key={j.id} onClick={() => abrir(j)}><span className="medio"><span className="t">{j.name}</span><span className="d">{(j.partsUsed || []).map(i => i.name).join(', ')}</span></span><span className="fin">{plata(totalDe(j))}</span></button>)}</div>;
}

// Lo que falta, agrupado por proveedor y listo para mandar.
function Pedidos({ lista }) {
  const suppliers = useDato('suppliers');
  const [cant, setCant] = useState({});
  const grupos = Object.entries(Object.groupBy ? Object.groupBy(lista, p => p.supplier?.trim() || '') : lista.reduce((m, p) => { const k = p.supplier?.trim() || ''; (m[k] ||= []).push(p); return m; }, {})).sort((a, b) => !a[0] - !b[0] || a[0].localeCompare(b[0], 'es'));
  return <div className="pila">{grupos.map(([prov, items]) => {
    const pedir = items.map(p => ({ ...p, pedir: cant[p.id] ?? cuantoPedir(p) })).filter(p => p.pedir > 0);
    const tel = suppliers.find(s => s.name?.toLowerCase() === prov.toLowerCase())?.phone, msj = mensajePedido(prov, pedir);
    return (
      <section className="panel" key={prov}><div className="titulo-panel"><h2>{prov || 'Sin proveedor'}</h2>
        {pedir.length > 0 && (telefonoWhatsApp(tel) ? <a className="btn chico" href={mensajeWhatsApp(tel, msj)} target="_blank" rel="noreferrer"><MessageCircle />Pedir</a> : <button className="btn chico" onClick={() => navigator.clipboard.writeText(msj).then(() => avisar('Pedido copiado'), () => avisar('No se pudo copiar', 'error'))}><Copy />Copiar pedido</button>)}</div>
        <div className="lista">{items.map(p => <div className="fila" key={p.id}><button className="medio" style={{ textAlign: 'left' }} onClick={() => ir('producto', p.id)}><span className="t">{p.name}</span><span className="d">Hay {p.quantity || 0}{Number(p.cost) > 0 && `, costó ${plata(p.cost)}`}</span></button><Contador valor={cant[p.id] ?? cuantoPedir(p)} cambiar={n => setCant({ ...cant, [p.id]: n })} etiqueta={p.name} /></div>)}</div>
      </section>);
  })}</div>;
}

const margen = p => (Number(p.cost) > 0 && Number(p.salePrice) > 0 ? Math.round((p.salePrice / p.cost - 1) * 100) : null);

// Se escribe el precio directo en la tabla; se guarda al salir de la celda o con Enter.
function CeldaPrecio({ p, campo, nombre }) {
  const actual = Number(p[campo]) || 0;
  const [v, setV] = useState(actual ? String(actual) : '');
  const guardar = () => { if (num(v) !== actual) hacer(() => guardarProducto({ id: p.id, [campo]: v }), 'Precio guardado'); };
  return <input className="celda" inputMode="decimal" value={v} placeholder="Cargar" aria-label={`${nombre} de ${p.name}`} onClick={e => e.stopPropagation()} onChange={e => setV(e.target.value)} onBlur={guardar}
    onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { e.stopPropagation(); setV(actual ? String(actual) : ''); } }} />;
}
