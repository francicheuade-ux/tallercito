import { useState } from 'react';
import { ClipboardCheck, ListPlus, Pencil, QrCode, ScanLine, Trash2 } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { ajustarVarios, borrarLugar, moverALugar, renombrarLugar } from '../nucleo/acciones';
import { cuantosTxt, lugaresDe, mismoLugar } from '../nucleo/lugares';
import { bajo, buscar } from '../nucleo/reglas';
import { Boton, Buscador, Cabecera, Campo, Confirmar, Contador, Hoja, Vacio } from '../ui/piezas';
import HojaEtiquetas from '../ui/HojaEtiquetas';
import { escanear, hacer } from '../ui/avisos';
import { ir, reemplazar } from '../ui/ruta';

// Un mueble o estante: qué hay, cuánto, y sumar o contar parado adelante.
export default function Lugar({ nombre }) {
  const inventory = useDato('inventory'), config = useDato('config'), lugares = lugaresDe(inventory, config);
  const l = lugares.find(x => mismoLugar(x.nombre, nombre));
  const [hoja, setHoja] = useState(''), [conteo, setConteo] = useState(null), [etiquetas, setEtiquetas] = useState(null);
  const cerrar = () => setHoja('');
  if (!l) return <Vacio titulo="Este lugar ya no existe"><button className="btn" onClick={() => reemplazar('stock', 'lugares')}>Ver los estantes</button></Vacio>;
  const items = [...l.items].sort((a, b) => (a.name || '').localeCompare(b.name || '', 'es')), hay = p => Number(p.quantity) || 0;
  const cambios = conteo ? items.filter(p => p.id in conteo && conteo[p.id] !== hay(p)).map(p => ({ id: p.id, delta: conteo[p.id] - hay(p) })) : [];
  return (
    <div className="angosta">
      <Cabecera titulo={l.nombre} detalle={cuantosTxt(items.length)} atras={['stock', 'lugares']} />
      {conteo ? <p className="alerta calma" style={{ marginBottom: 12 }}>Contá lo que ves y corregí solo lo que no coincide.</p> : (
        <div className="botones lugar-botones">
          <button className="btn primario" onClick={() => escanear({ lugar: l.nombre })}><ScanLine />Guardar repuestos acá</button>
          <button className="btn" onClick={() => setHoja('elegir')}><ListPlus />Elegir de la lista</button>
          {items.length > 0 && <button className="btn" onClick={() => setConteo({})}><ClipboardCheck />Contar</button>}
          <button className="btn" onClick={() => setEtiquetas([{ lugar: l.nombre, n: 1 }])}><QrCode />Etiqueta</button>
        </div>)}
      {!items.length ? <Vacio titulo="Todavía no hay nada anotado acá" /> : <div className="lista">{items.map(p => {
        const n = conteo?.[p.id] ?? hay(p);
        return conteo
          ? <div className="fila" key={p.id}><span className="medio"><span className="t">{p.name}</span><span className="d">{n === hay(p) ? `Dice ${hay(p)}` : `Decía ${hay(p)}, contaste ${n}`}</span></span><Contador valor={n} cambiar={x => setConteo({ ...conteo, [p.id]: x })} etiqueta={p.name} /></div>
          : <button className="fila" key={p.id} onClick={() => ir('producto', p.id)}><span className={`ico ${bajo(p) ? 'rojo' : ''}`} aria-label={`Quedan ${hay(p)}`}>{hay(p)}</span><span className="medio"><span className="t">{p.name}</span>{bajo(p) && <span className="d">Reponer</span>}</span></button>;
      })}</div>}
      {conteo ? (
        <div className="guardar"><button className="btn" onClick={() => setConteo(null)}>Cancelar</button>{cambios.length
          ? <Boton className="btn primario" alTocar={() => ajustarVarios(cambios, `Conteo de ${l.nombre}`)} exito="Stock corregido" luego={() => setConteo(null)}>{cambios.length === 1 ? 'Corregir 1 repuesto' : `Corregir ${cambios.length} repuestos`}</Boton>
          : <button className="btn primario" onClick={() => setConteo(null)}>Está todo bien</button>}</div>
      ) : (
        <div className="botones" style={{ justifyContent: 'center', marginTop: 14 }}><button className="enlace" onClick={() => setHoja('nombre')}><Pencil size={17} />Cambiar el nombre</button><button className="enlace rojo" onClick={() => setHoja('borrar')}><Trash2 size={17} />Borrar</button></div>)}
      <HojaEtiquetas pedido={etiquetas} cerrar={() => setEtiquetas(null)} />
      <Hoja abierta={hoja === 'elegir'} cerrar={cerrar} titulo={`Guardar en ${l.nombre}`}><Elegir nombre={l.nombre} inventory={inventory} cerrar={cerrar} /></Hoja>
      <Hoja abierta={hoja === 'nombre'} cerrar={cerrar} titulo="Cambiar el nombre"><Nombre l={l} lugares={lugares} /></Hoja>
      <Confirmar abierta={hoja === 'borrar'} cerrar={cerrar} titulo={`¿Borrar ${l.nombre}?`} texto={items.length ? `Los repuestos no se borran: ${items.length === 1 ? 'queda 1' : `quedan ${items.length}`} sin lugar anotado. La etiqueta pegada deja de servir.` : 'La etiqueta pegada deja de servir.'} boton="Borrar lugar" accion={() => borrarLugar(l.nombre)} exito="Lugar borrado" luego={() => reemplazar('stock', 'lugares')} />
    </div>
  );
}

// Para acomodar muchos de una vez. Primero salen los que no tienen lugar.
function Elegir({ nombre, inventory, cerrar }) {
  const [q, setQ] = useState(''), [ids, setIds] = useState([]);
  const lista = inventory.filter(p => !mismoLugar(p.location, nombre) && buscar(q, p.name, p.sku, p.barcode, p.etiqueta, p.location))
    .sort((a, b) => !!a.location?.trim() - !!b.location?.trim() || (a.name || '').localeCompare(b.name || '', 'es'));
  return (
    <div className="formulario">
      <Buscador valor={q} cambiar={setQ} placeholder="Buscar repuesto" />
      {!lista.length ? <p className="suave">No hay otros repuestos para agregar.</p> : <div className="lista et-lista">{lista.slice(0, 80).map(p => (
        <label className="fila" key={p.id}><input type="checkbox" checked={ids.includes(p.id)} onChange={() => setIds(ids.includes(p.id) ? ids.filter(x => x !== p.id) : [...ids, p.id])} /><span className="medio"><span className="t">{p.name}</span><span className="d">{p.location?.trim() ? `Ahora en ${p.location}` : 'Sin lugar'}</span></span></label>))}</div>}
      {lista.length > 80 && <p className="suave chica">Hay más. Escribí el nombre para encontrarlos.</p>}
      <Boton className="btn primario" disabled={!ids.length || undefined} alTocar={() => moverALugar(ids, nombre)} exito={`Guardado en ${nombre}`} luego={cerrar}>{ids.length ? `Guardar ${cuantosTxt(ids.length)} acá` : 'Elegí los repuestos'}</Boton>
    </div>
  );
}

function Nombre({ l, lugares }) {
  const [t, setT] = useState(l.nombre), otro = lugares.find(x => x !== l && x.nombre !== l.nombre && mismoLugar(x.nombre, t));
  const enviar = async e => {
    e.preventDefault();
    const final = await hacer(() => renombrarLugar(l.nombre, t), otro ? 'Lugares juntados' : 'Nombre cambiado');
    if (final) reemplazar('lugar', final);
  };
  return (
    <form className="formulario" onSubmit={enviar}>
      <Campo etiqueta="Nombre" ayuda={otro ? `Ya existe ${otro.nombre}. Los dos quedan como uno solo.` : 'El QR ya pegado sigue sirviendo.'}><input value={t} onChange={e => setT(e.target.value)} required pattern=".*\S.*" maxLength={60} autoComplete="off" data-foco /></Campo>
      <button className="btn primario">{otro ? `Juntar con ${otro.nombre}` : 'Guardar'}</button>
    </form>
  );
}
