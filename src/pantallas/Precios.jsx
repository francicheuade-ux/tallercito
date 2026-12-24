import { useMemo, useRef, useState } from 'react';
import { FileSpreadsheet, Percent, Search, Undo2, X } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { cambiarPrecios } from '../nucleo/acciones';
import { buscar, num, plata } from '../nucleo/reglas';
import { cambia, columnas, conLista, emparejar, fijarGanancia, leerArchivo, leerTexto, renglonesDe, subir } from '../nucleo/precios';
import { Boton, Cabecera, Campo, Pestanas, Vacio } from '../ui/piezas';
import { avisar, hacer } from '../ui/avisos';

// Sobrevive a cambiar de pantalla: el último cambio se puede deshacer mientras la app siga abierta.
let ultimo = null;
const porNombre = (a, b) => (a.name || '').localeCompare(b.name || '', 'es');

export default function Precios() {
  const [modo, setModo] = useState('pct');
  const [hecho, setHecho] = useState(ultimo);
  const aplicar = async cambios => {
    const antes = await hacer(() => cambiarPrecios(cambios), `Listo: ${cambios.length} ${cambios.length === 1 ? 'precio cambiado' : 'precios cambiados'}`);
    if (antes) { ultimo = antes; setHecho(antes); window.scrollTo(0, 0); }
    return antes;
  };
  return (
    <div className="precios">
      <Cabecera titulo="Actualizar precios" atras={['stock']} />
      {hecho && <div className="alerta hecho"><span>{hecho.length === 1 ? 'Cambiaste 1 precio.' : `Cambiaste ${hecho.length} precios.`} Los presupuestos ya hechos quedan como estaban.</span><Boton className="btn chico" alTocar={() => cambiarPrecios(hecho)} exito="Precios como estaban" luego={() => { ultimo = null; setHecho(null); }}><Undo2 />Deshacer</Boton></div>}
      <Pestanas etiqueta="Cómo actualizar" valor={modo} cambiar={setModo} opciones={[{ id: 'pct', titulo: 'Por porcentaje' }, { id: 'lista', titulo: 'Con la lista del proveedor' }]} />
      {modo === 'pct' ? <Porcentaje aplicar={aplicar} /> : <Lista aplicar={aplicar} />}
    </div>
  );
}

const Redondeo = ({ valor, cambiar }) => <Campo etiqueta="Redondear a"><select value={valor} onChange={e => cambiar(Number(e.target.value))}>{[[1, 'Sin redondear'], [10, '$ 10'], [100, '$ 100'], [500, '$ 500'], [1000, '$ 1.000']].map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Campo>;

// Un porcentaje con coma y con signo: "-5", "7,5".
const pctDe = t => { const n = Number(String(t).replace(',', '.').replace(/[^\d.-]/g, '')); return Number.isFinite(n) ? n : 0; };

function Porcentaje({ aplicar }) {
  const inventory = useDato('inventory'), categories = useDato('categories'), jobs = useDato('jobs');
  const [f, setF] = useState({ prov: '', cat: '', que: 'ambos', pct: '', a: 100, mano: false });
  const [fuera, setFuera] = useState(new Set());
  const pon = c => { setF({ ...f, ...c }); if ('prov' in c || 'cat' in c) setFuera(new Set()); };
  const proveedores = [...new Set(inventory.map(p => p.supplier?.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
  const elegidos = inventory.filter(p => (!f.prov || p.supplier?.trim() === f.prov) && (!f.cat || p.categoryId === f.cat)).sort(porNombre);
  const pct = pctDe(f.pct), valido = pct > -100 && pct !== 0 && pct <= 1000, ganancia = f.que === 'ganancia';
  const cambios = !valido || (ganancia && pct < 0) ? [] : ganancia ? fijarGanancia(elegidos, { pct, a: f.a }) : subir(elegidos, { pct, que: f.que, a: f.a });
  const conMano = jobs.filter(j => num(j.laborCost) > 0);
  const mano = f.mano && !ganancia && valido ? subir(conMano.map(j => ({ id: j.id, name: j.name, salePrice: j.laborCost })), { pct, que: 'venta', a: f.a }) : [];
  const van = cambios.filter(c => !fuera.has(c.p.id)), total = van.length + mano.length;
  const sinPrecio = elegidos.filter(p => (ganancia ? !(Number(p.cost) > 0) : !(f.que !== 'venta' && Number(p.cost) > 0) && !(f.que !== 'costo' && Number(p.salePrice) > 0))).length;
  const guardar = async () => {
    if (await aplicar([...van.map(({ p, ...c }) => ({ id: p.id, ...c })), ...mano.map(c => ({ tabla: 'jobs', id: c.p.id, laborCost: c.salePrice }))])) setF({ ...f, pct: '' });
  };
  return (
    <div className="precios-cuerpo">
      <section className="panel formulario">
        <Campo etiqueta="Proveedor"><select value={f.prov} onChange={e => pon({ prov: e.target.value })}><option value="">Todos</option>{proveedores.map(s => <option key={s}>{s}</option>)}</select></Campo>
        <Campo etiqueta="Categoría"><select value={f.cat} onChange={e => pon({ cat: e.target.value })}><option value="">Todas</option>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Campo>
        <Campo etiqueta="Qué cambiar"><select value={f.que} onChange={e => pon({ que: e.target.value })}><option value="ambos">Costo y precio de venta</option><option value="venta">Solo precio de venta</option><option value="costo">Solo costo</option><option value="ganancia">Poner el precio de venta según el costo</option></select></Campo>
        <div className="par">
          <Campo etiqueta={ganancia ? 'Ganancia sobre el costo' : 'Cuánto sube'} ayuda={ganancia ? '' : 'Con menos adelante, baja.'}><span className="campo-plata"><input inputMode="text" value={f.pct} onChange={e => pon({ pct: e.target.value })} placeholder={ganancia ? '50' : '8'} /><span aria-hidden>%</span></span></Campo>
          <Redondeo valor={f.a} cambiar={a => pon({ a })} />
        </div>
        {conMano.length > 0 && !ganancia && <label className="interruptor"><input type="checkbox" checked={f.mano} onChange={e => pon({ mano: e.target.checked })} />También la mano de obra de mis trabajos armados</label>}
        <button type="button" className="btn primario" disabled={!total} onClick={guardar}>{total ? `Cambiar ${total} ${total === 1 ? 'precio' : 'precios'}` : 'Cambiar precios'}</button>
      </section>
      <section className="panel">
        <div className="titulo-panel"><h2>Así van a quedar</h2></div>
        {sinPrecio > 0 && <p className="suave chica nota-panel">{sinPrecio === 1 ? 'Un repuesto queda afuera porque no tiene' : `${sinPrecio} repuestos quedan afuera porque no tienen`} {ganancia ? 'costo' : 'precio'} cargado.</p>}
        {!cambios.length && !mano.length ? <Vacio icono={Percent} titulo={valido ? 'No cambia ningún precio' : 'Poné el porcentaje para ver los precios nuevos'} /> : (
          <div className="lista">
            {cambios.map(c => <Cambio key={c.p.id} c={c} va={!fuera.has(c.p.id)} tildar={() => setFuera(s => { const n = new Set(s); if (!n.delete(c.p.id)) n.add(c.p.id); return n; })} />)}
            {mano.map(c => <div className="fila cambio" key={c.p.id}><span className="medio"><span className="t">{c.p.name}</span><span className="d"><Paso t="Mano de obra" de={c.p.salePrice} a={c.salePrice} /></span></span></div>)}
          </div>)}
      </section>
    </div>
  );
}

const Paso = ({ t, de, a }) => <span className="paso">{t} {Number(de) > 0 ? <s>{plata(de)}</s> : ''} <b>{plata(a)}</b></span>;
function Cambio({ c, va, tildar, children }) {
  return (
    <div className={`fila cambio ${va ? '' : 'fuera'}`}>
      <label><input type="checkbox" checked={va} onChange={tildar} aria-label={`Cambiar ${c.p.name}`} />
        <span className="medio"><span className="t">{c.p.name}</span>{children}
          <span className="d">{c.cost !== undefined && <Paso t="Costo" de={c.p.cost} a={c.cost} />}{c.salePrice !== undefined && <Paso t="Venta" de={c.p.salePrice} a={c.salePrice} />}{!c.salePrice && !Number(c.p.salePrice) && <span className="paso">Sin precio de venta</span>}</span></span>
      </label>
    </div>
  );
}

function Lista({ aplicar }) {
  const inventory = useDato('inventory'), suppliers = useDato('suppliers');
  const [filas, setFilas] = useState(null);
  const [col, setCol] = useState(null);
  const [nombre, setNombre] = useState('');
  const [mal, setMal] = useState('');
  const [leyendo, setLeyendo] = useState(false);
  const [f, setF] = useState({ prov: '', iva: false, descuento: '', ganancia: '', a: 100 });
  const [aMano, setAMano] = useState({}); // repuesto → renglón elegido; null si se descartó
  const [fuera, setFuera] = useState(new Set());
  const archivo = useRef(null);
  const abrir = (datos, n) => {
    const c = columnas(datos);
    if (!renglonesDe(datos, c).length) { setMal('No encontramos precios ahí. Tiene que haber una columna con el precio y otra con el código o el nombre.'); return; }
    setMal(''); setFilas(datos); setCol(c); setNombre(n); setAMano({}); setFuera(new Set());
  };
  const elegir = async a => {
    if (!a) return;
    setLeyendo(true);
    try { abrir(await leerArchivo(a), a.name); } catch (e) { console.error(e); setMal(/^Es un|^El archivo/.test(e.message) ? e.message : 'No se pudo leer ese archivo. Probá copiando las celdas y pegándolas acá.'); }
    setLeyendo(false);
  };
  const renglones = useMemo(() => (filas ? renglonesDe(filas, col) : []), [filas, col]);
  const parejas = useMemo(() => emparejar([...inventory].sort(porNombre), renglones), [inventory, renglones]);
  const proveedores = [...new Set([...suppliers.map(s => s.name), ...inventory.map(p => p.supplier?.trim())].filter(Boolean))];

  if (!inventory.length) return <Vacio icono={FileSpreadsheet} titulo="Primero cargá tus repuestos en el stock" />;
  if (!filas) return (
    <section className="panel formulario angosta">
      <p>Subí la lista que te manda el proveedor. Buscamos tus repuestos ahí adentro y te mostramos los precios nuevos antes de cambiar nada.</p>
      <button type="button" className="btn primario" disabled={leyendo} onClick={() => archivo.current.click()}><FileSpreadsheet />{leyendo ? 'Leyendo…' : 'Elegir archivo de Excel'}</button>
      <input ref={archivo} type="file" hidden accept=".xlsx,.xls,.csv,.txt,.tsv" onChange={e => { elegir(e.target.files[0]); e.target.value = ''; }} />
      <Campo etiqueta="O pegá las celdas copiadas de Excel"><textarea placeholder="Código, nombre y precio" onPaste={e => { const t = e.clipboardData.getData('text'); if (t.trim()) { e.preventDefault(); abrir(leerTexto(t), 'Lista pegada'); } }} /></Campo>
      {mal && <div className="alerta mal" role="alert">{mal}</div>}
    </section>
  );

  const opc = { iva: f.iva, descuento: Math.min(99, Math.max(0, pctDe(f.descuento))), ganancia: Math.max(0, pctDe(f.ganancia)), a: f.a };
  const conRenglon = parejas.map(x => ({ ...x, r: x.p.id in aMano ? aMano[x.p.id] : x.r }));
  const hallados = conRenglon.filter(x => x.r).map(x => ({ ...conLista(x, opc), r: x.r }));
  const nuevoProv = c => !!f.prov.trim() && c.p.supplier?.trim() !== f.prov.trim();
  const cambios = hallados.filter(c => cambia(c) || nuevoProv(c)), iguales = hallados.length - cambios.length, faltan = conRenglon.filter(x => !x.r);
  const van = cambios.filter(c => !fuera.has(c.p.id));
  const guardar = async () => {
    if (await aplicar(van.map(c => ({ id: c.p.id, cost: c.cost, salePrice: c.salePrice, codigoLista: c.codigoLista, supplier: nuevoProv(c) ? f.prov.trim() : undefined })))) { setFilas(null); setCol(null); }
  };
  const columna = (k, t, vacia) => <Campo etiqueta={t}><select value={col[k]} onChange={e => { setCol({ ...col, [k]: Number(e.target.value) }); setAMano({}); }}>{vacia && <option value={-1}>No tiene</option>}{col.titulos.map((x, i) => <option key={i} value={i}>{x}</option>)}</select></Campo>;
  return (
    <div className="precios-cuerpo">
      <section className="panel formulario">
        <div className="elegido"><span className="medio"><b>{nombre}</b><br /><span className="suave chica">{renglones.length.toLocaleString('es-AR')} precios</span></span><button type="button" className="btn chico" onClick={() => setFilas(null)}>Cambiar</button></div>
        <Campo etiqueta="De qué proveedor es" ayuda="Queda anotado en cada repuesto."><input value={f.prov} onChange={e => setF({ ...f, prov: e.target.value })} list="provs" autoComplete="off" /></Campo>
        <datalist id="provs">{proveedores.map(s => <option key={s} value={s} />)}</datalist>
        <label className="interruptor"><input type="checkbox" checked={f.iva} onChange={e => setF({ ...f, iva: e.target.checked })} />Los precios vienen sin IVA: sumar 21%</label>
        <div className="par">
          <Campo etiqueta="Descuento que te hacen"><span className="campo-plata"><input inputMode="decimal" value={f.descuento} onChange={e => setF({ ...f, descuento: e.target.value })} placeholder="0" /><span aria-hidden>%</span></span></Campo>
          <Redondeo valor={f.a} cambiar={a => setF({ ...f, a })} />
        </div>
        <Campo etiqueta="Ganancia para los que no tienen precio de venta" ayuda="Los que ya tienen mantienen la ganancia de siempre."><span className="campo-plata"><input inputMode="decimal" value={f.ganancia} onChange={e => setF({ ...f, ganancia: e.target.value })} placeholder="50" /><span aria-hidden>%</span></span></Campo>
        <details><summary>Columnas de la lista</summary><div className="formulario">{columna('precio', 'Precio')}{columna('codigo', 'Código', true)}{columna('nombre', 'Nombre', true)}</div></details>
        <button type="button" className="btn primario" disabled={!van.length} onClick={guardar}>{van.length ? `Actualizar ${van.length} ${van.length === 1 ? 'repuesto' : 'repuestos'}` : 'Actualizar repuestos'}</button>
      </section>
      <div className="pila">
        <section className="panel">
          <div className="titulo-panel"><h2>Encontrados en la lista</h2><span className="suave">{hallados.length} de {inventory.length}</span></div>
          {iguales > 0 && <p className="suave chica nota-panel">{iguales === 1 ? 'Uno ya tiene' : `${iguales} ya tienen`} el precio de la lista.</p>}
          {!cambios.length ? <p className="suave">{hallados.length ? 'No hay nada para cambiar.' : 'Ninguno coincide por código ni por nombre. Elegilos abajo una vez y la próxima lista los encuentra por el código.'}</p> : <div className="lista">{cambios.map(c => (
            <div className="con-quitar" key={c.p.id}><Cambio c={c} va={!fuera.has(c.p.id)} tildar={() => setFuera(s => { const n = new Set(s); if (!n.delete(c.p.id)) n.add(c.p.id); return n; })}><span className="d">En la lista: {[c.r.codigo, c.r.nombre].filter(Boolean).join(', ')}</span></Cambio>
              <button type="button" className="icono-btn" onClick={() => setAMano({ ...aMano, [c.p.id]: null })} aria-label={`No es ${c.p.name}`} title="No es este"><X /></button></div>))}</div>}
        </section>
        {faltan.length > 0 && <section className="panel">
          <div className="titulo-panel"><h2>Sin encontrar</h2><span className="suave">{faltan.length}</span></div>
          <p className="suave chica nota-panel">Si alguno está en la lista con otro nombre, elegilo. Queda recordado por su código.</p>
          <div className="lista">{faltan.map(x => <Falta key={x.p.id} x={x} renglones={renglones} elegir={r => { setAMano({ ...aMano, [x.p.id]: r }); avisar(`${x.p.name}: ${plata(r.precio)}`); }} />)}</div>
        </section>}
      </div>
    </div>
  );
}

function Falta({ x, renglones, elegir }) {
  const [abierto, setAbierto] = useState(false);
  const [q, setQ] = useState('');
  const palabras = q.trim().split(/\s+/);
  const opciones = q.trim() ? renglones.filter(r => palabras.every(w => buscar(w, r.nombre, r.codigo))).slice(0, 8) : x.parecidos || [];
  return (
    <div className="falta">
      <button type="button" className="fila" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}><span className="medio"><span className="t">{x.p.name}</span>{x.parecidos?.length > 0 && <span className="d">{x.parecidos.length === 1 ? 'Hay uno parecido' : `Hay ${x.parecidos.length} parecidos`}</span>}</span><Search /></button>
      {abierto && <div className="falta-cuerpo campo"><input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar en la lista" aria-label={`Buscar ${x.p.name} en la lista`} autoComplete="off" />
        {opciones.length > 0 ? <div className="sugerencias">{opciones.map((r, i) => <button type="button" className="fila" key={i} onClick={() => elegir(r)}><span className="medio"><span className="t">{r.nombre || r.codigo}</span>{r.nombre && <span className="d">{r.codigo}</span>}</span><span className="fin">{plata(r.precio)}</span></button>)}</div> : q.trim() && <p className="suave chica">No está en la lista.</p>}</div>}
    </div>
  );
}
