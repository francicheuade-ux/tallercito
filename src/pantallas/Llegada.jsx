import { useState } from 'react';
import { CircleCheck, Minus, Plus, QrCode, ScanLine, Trash2, Truck } from 'lucide-react';
import { leer as leerDatos, useDato } from '../nucleo/almacen';
import { recibir } from '../nucleo/acciones';
import { guardarLlegada, leerLlegada } from '../nucleo/llegada';
import { lugaresDe, nombreLugar } from '../nucleo/lugares';
import { buscar, codigoDe, num, plata } from '../nucleo/reglas';
import { Boton, Cabecera, Campo, Plata, Vacio } from '../ui/piezas';
import HojaEtiquetas from '../ui/HojaEtiquetas';
import { escanear } from '../ui/avisos';
import { ir } from '../ui/ruta';

const deStock = p => ({ id: p.id, name: p.name, cost: Number(p.cost) || '', salePrice: Number(p.salePrice) || '', location: p.location || '' });
const unidades = l => l.reduce((s, x) => s + num(x.qty), 0);

// Llegó mercadería: un producto por vez, con la caja en la mano. Se escanea, se dice cuántos y sigue el próximo.
export default function Llegada() {
  const inventory = useDato('inventory');
  const [lista, setLista] = useState(leerLlegada), [uno, setUno] = useState(null), [listos, setListos] = useState(null), [etiquetas, setEtiquetas] = useState(null);
  const poner = l => { setLista(l); guardarLlegada(l); };

  // Se mira lo guardado y no la pantalla: al encadenar escaneos, la última caja ya tiene que estar.
  // Si ya estaba en esta entrega, se abre ese mismo renglón con uno más.
  const abrir = x => {
    const ahora = leerLlegada(), i = ahora.findIndex(y => (x.id ? y.id === x.id : x.barcode && y.barcode === x.barcode));
    setListos(null);
    setUno(i >= 0 ? { ...ahora[i], qty: num(ahora[i].qty) + 1, i, n: Date.now() } : { qty: 1, name: '', cost: '', salePrice: '', location: '', ...x, n: Date.now() });
  };
  const leer = () => escanear({ alCodigo: c => { const p = codigoDe(leerDatos().inventory, c); abrir(p ? deStock(p) : { barcode: c }); } });
  const anotar = (x, seguir) => {
    const { i, n: _n, ...it } = x;
    poner(i >= 0 ? lista.map((y, j) => (j === i ? it : y)) : [...lista, it]);
    setUno(null);
    if (seguir) leer();
  };

  if (uno) return <Uno key={uno.n} x={uno} anotar={anotar} cancelar={() => setUno(null)} quitar={uno.i >= 0 ? () => { poner(lista.filter((_, j) => j !== uno.i)); setUno(null); } : null} lista={lista} />;
  if (listos) {
    const sin = listos.filter(x => { const p = inventory.find(y => y.id === x.id); return p && !p.barcode; });
    return (
      <div className="angosta llegada">
        <Cabecera titulo="Llegó mercadería" atras={['stock']} />
        <section className="panel formulario guardado">
          <CircleCheck className="tilde" aria-hidden />
          <div><h2>Stock al día</h2><p className="suave">{unidades(listos) === 1 ? 'Sumaste 1 unidad' : `Sumaste ${unidades(listos)} unidades`}</p></div>
          {sin.length > 0 && <button className="btn primario grande" onClick={() => setEtiquetas(sin.map(x => ({ id: x.id, n: Math.max(1, Math.round(num(x.qty))) })))}><QrCode />{sin.length === 1 ? 'Etiqueta del que vino sin código' : `Etiquetas de los ${sin.length} sin código`}</button>}
          <button className={`btn ${sin.length ? '' : 'primario grande'}`} onClick={() => ir('stock')}>Ver el stock</button>
          <button className="btn" onClick={() => setListos(null)}>Cargar otra entrega</button>
        </section>
        <HojaEtiquetas pedido={etiquetas} cerrar={() => setEtiquetas(null)} />
      </div>
    );
  }
  return (
    <div className="angosta llegada">
      <Cabecera titulo="Llegó mercadería" detalle={lista.length ? 'Todavía no se sumó al stock' : ''} atras={['stock']} />
      <div className="pila">
        <button className={`btn grande ${lista.length ? '' : 'primario'}`} onClick={leer}><ScanLine />{lista.length ? 'Escanear otro' : 'Escanear el primero'}</button>
        <button className="btn" onClick={() => abrir({})}>No tiene código, lo escribo</button>
        {!lista.length ? <Vacio icono={Truck} titulo="Agarrá una caja y escaneala">Si ya la conocemos, solo ponés cuántas llegaron. Si es nueva, le ponés el nombre una sola vez.</Vacio>
          : <div className="lista">{lista.map((x, i) => <button className="fila" key={x.id || x.barcode || `${x.name}${i}`} onClick={() => setUno({ ...x, i, n: Date.now() })}><span className="ico azul">{x.qty}</span><span className="medio"><span className="t">{x.name}</span><span className="d">{[!x.id && 'Nuevo', x.location && `Va en ${x.location}`, num(x.cost) > 0 && `costó ${plata(x.cost)}`].filter(Boolean).join(', ')}</span></span></button>)}</div>}
      </div>
      {lista.length > 0 && <div className="guardar llegada-fin">
        <button className="btn" onClick={() => ir('compra', 'nueva')}>Anotar la factura</button>
        <Boton className="btn primario" alTocar={() => recibir(lista)} luego={r => { poner([]); setListos(r); }}>Sumar al stock</Boton>
      </div>}
    </div>
  );
}

function Uno({ x, anotar, cancelar, quitar, lista }) {
  const inventory = useDato('inventory'), config = useDato('config');
  const [f, setF] = useState(x), [falta, setFalta] = useState(''), [mas, setMas] = useState(!x.id);
  const pon = k => v => { setF(y => ({ ...y, [k]: v?.target ? v.target.value : v })); setFalta(''); };
  const p = f.id && inventory.find(y => y.id === f.id), lugares = lugaresDe(inventory, config);
  const costo = num(f.cost), venta = num(f.salePrice), antes = p && Number(p.cost) > 0 && Number(p.salePrice) > 0 ? p.salePrice / p.cost : 0;
  const parecidos = !f.id && f.name.trim().length > 2 ? inventory.filter(y => f.name.trim().split(/\s+/).every(t => buscar(t, y.name))).slice(0, 3) : [];
  const recientes = [...new Set(lista.map(y => y.location).filter(Boolean))].slice(-3);
  // Un repuesto que ya estaba sin código de fábrica se queda con el que se acaba de leer.
  const esEste = y => { const ya = lista.findIndex(z => z.id === y.id); setF({ ...(ya >= 0 ? { ...lista[ya], qty: num(lista[ya].qty) + num(f.qty), i: ya } : { ...deStock(y), qty: f.qty, i: f.i }), n: f.n, ...(f.barcode && !y.barcode ? { barcode: f.barcode } : {}) }); setMas(false); };
  const enviar = seguir => {
    if (!f.name.trim()) { setFalta('name'); return; }
    if (num(f.qty) <= 0) { setFalta('qty'); return; }
    anotar({ ...f, name: f.name.trim(), qty: num(f.qty), location: nombreLugar(f.location, lugares) }, seguir);
  };
  return (
    <form className="angosta llegada" noValidate onSubmit={e => { e.preventDefault(); enviar(true); }}>
      <Cabecera titulo={p ? p.name : 'Producto nuevo'} detalle={p ? `Hay ${p.quantity || 0}${p.location ? `, en ${p.location}` : ''}` : f.barcode ? `Código ${f.barcode}` : ''} />
      <section className="panel formulario">
        {!p && <Campo etiqueta="¿Qué es?" error={falta === 'name' && 'Poné el nombre.'}><input value={f.name} onChange={pon('name')} placeholder="Filtro de aceite Ranger" autoComplete="off" autoFocus /></Campo>}
        {parecidos.length > 0 && <div className="campo"><span className="etiqueta">¿Es alguno de estos?</span><div className="opciones">{parecidos.map(y => <button type="button" key={y.id} onClick={() => esEste(y)}>{y.name}</button>)}</div></div>}
        <Campo etiqueta="¿Cuántos llegaron?" error={falta === 'qty' && 'Poné cuántos llegaron.'}><span className="cuantos">
          <button type="button" className="btn gris" onClick={() => pon('qty')(Math.max(1, num(f.qty) - 1))} aria-label="Uno menos"><Minus /></button>
          <input inputMode="decimal" value={f.qty} onChange={pon('qty')} onFocus={e => e.target.select()} autoComplete="off" />
          <button type="button" className="btn gris" onClick={() => pon('qty')(num(f.qty) + 1)} aria-label="Uno más"><Plus /></button>
        </span></Campo>
        {!mas ? <button type="button" className="enlace" onClick={() => setMas(true)}>Cambió el precio o el lugar</button> : <>
          <div className="par"><Campo etiqueta="Costo por unidad"><Plata valor={f.cost} cambiar={pon('cost')} /></Campo><Campo etiqueta="Precio de venta"><Plata valor={f.salePrice} cambiar={pon('salePrice')} /></Campo></div>
          {costo > 0 && (antes ? costo !== Number(p.cost) && Math.round(costo * antes) !== venta && <div className="opciones"><button type="button" onClick={() => pon('salePrice')(String(Math.round(costo * antes)))}>Ganar lo mismo que antes: {plata(costo * antes)}</button></div>
            : !venta && <div className="opciones">{[30, 50, 80, 100].map(m => <button type="button" key={m} onClick={() => pon('salePrice')(String(Math.round(costo * (1 + m / 100))))}>+{m}%: {plata(costo * (1 + m / 100))}</button>)}</div>)}
          <Campo etiqueta="¿Dónde lo guardás?"><span className="con-boton"><input value={f.location} onChange={pon('location')} placeholder="Estante 3" list="lugares" autoComplete="off" /><button type="button" className="btn gris" onClick={() => escanear({ alLugar: pon('location') })} aria-label="Escanear el estante"><ScanLine /></button></span></Campo>
          <datalist id="lugares">{lugares.map(l => <option key={l.nombre} value={l.nombre} />)}</datalist>
          {!f.location && recientes.length > 0 && <div className="opciones">{recientes.map(l => <button type="button" key={l} onClick={() => pon('location')(l)}>{l}</button>)}</div>}
          {!p && <p className="suave chica">El precio y el lugar los podés dejar para después.</p>}
        </>}
        <button className="btn primario grande"><ScanLine />Listo, escanear el siguiente</button>
        <button type="button" className="btn" onClick={() => enviar(false)}>Listo, ver la lista</button>
        <button type="button" className={`enlace ${quitar ? 'rojo' : ''}`} style={{ justifySelf: 'center' }} onClick={quitar || cancelar}>{quitar ? <><Trash2 size={17} />Sacar de la lista</> : 'Cancelar'}</button>
      </section>
    </form>
  );
}
