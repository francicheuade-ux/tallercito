import { useEffect, useState } from 'react';
import { Printer, Share } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { asegurarEtiquetas, asegurarLugares } from '../nucleo/acciones';
import { lugaresDe, mismoLugar } from '../nucleo/lugares';
import { FORMATOS, prepararQR, verEtiqueta, imprimirEtiquetas } from '../nucleo/etiquetas';
import { pedirImpresion, reintentar, useEquipo } from '../nucleo/equipo';
import { compartir, dibujar, itemDe, TOPE_COMPARTIR } from '../nucleo/rollo';
import { Hoja, Campo, Contador, Boton } from './piezas';
import { avisar } from './avisos';

// pedido: [{ id, n }] repuestos y cuántas etiquetas de cada uno, o [{ lugar, n }] para muebles y estantes.
export default function HojaEtiquetas({ pedido, cerrar }) {
  return <Hoja abierta={!!pedido} cerrar={cerrar} titulo="Imprimir etiquetas">{pedido && <Armar pedido={pedido} />}</Hoja>;
}

const guardado = () => { try { return localStorage.getItem('tm_etiqueta'); } catch { return null; } };

function Armar({ pedido }) {
  const inventory = useDato('inventory'), config = useDato('config'), deLugares = !!pedido[0]?.lugar;
  const [cant, setCant] = useState(() => Object.fromEntries(pedido.map(x => [x.id || x.lugar, x.n])));
  const [formato, setFormato] = useState(() => (FORMATOS.find(f => f.id === guardado()) || FORMATOS[0]).id);
  const [usadas, setUsadas] = useState('');
  const [listos, setListos] = useState('');
  const f = FORMATOS.find(x => x.id === formato);
  const hay = deLugares ? lugaresDe(inventory, config) : [];
  const lista = pedido.map(x => (x.lugar ? { id: x.lugar, name: x.lugar, esLugar: true, etiqueta: hay.find(l => mismoLugar(l.nombre, x.lugar))?.codigo } : inventory.find(p => p.id === x.id))).filter(Boolean);
  const codigos = lista.every(p => p.etiqueta) ? lista.map(p => p.etiqueta).join(' ') : '';
  const total = lista.reduce((s, p) => s + cant[p.id], 0);
  const lugar = f.col && !f.cortar ? Math.min(f.col * f.fil - 1, Math.max(0, parseInt(usadas, 10) || 0)) : 0;

  // Los que todavía no tienen código propio lo reciben acá.
  useEffect(() => { (pedido[0]?.lugar ? asegurarLugares(pedido.map(x => x.lugar)) : asegurarEtiquetas(pedido.map(x => x.id))).catch(e => { console.error(e); avisar('No se pudieron crear los códigos. Revisá la conexión.', 'error'); }); }, [pedido]);
  useEffect(() => {
    if (!codigos) return;
    let vivo = true;
    prepararQR(codigos.split(' ')).then(() => vivo && setListos(codigos), e => { console.error(e); avisar('No se pudo armar el QR', 'error'); });
    return () => { vivo = false; };
  }, [codigos]);

  const listo = !!codigos && listos === codigos;
  const elegir = id => { setFormato(id); try { localStorage.setItem('tm_etiqueta', id); } catch { /* sin guardar */ } };
  const todas = fn => setCant(Object.fromEntries(lista.map(p => [p.id, fn(p)])));
  const imprimir = () => {
    if (!imprimirEtiquetas(lista.map(p => ({ p, n: cant[p.id] })), f, lugar)) avisar('El navegador bloqueó la ventana. Permití las ventanas emergentes.', 'error');
  };
  const muestra = lista.find(p => cant[p.id] > 0) || lista[0];
  const portatil = f.id === 'portatil';
  if (!muestra) return <p className="suave">Estos repuestos ya no están en el stock.</p>;
  return (
    <div className="formulario">
      {portatil ? <MuestraPortatil p={listo ? muestra : null} /> : <div className="et-muestra" style={{ height: `calc(${f.alto}mm + 24px)` }}>{listo && <iframe title="Muestra de la etiqueta" srcDoc={verEtiqueta(muestra, f)} style={{ width: `${f.ancho}mm`, height: `${f.alto}mm` }} />}</div>}
      <Campo etiqueta="Papel" ayuda={f.detalle}><select value={formato} onChange={e => elegir(e.target.value)}>{FORMATOS.map(x => <option key={x.id} value={x.id}>{x.titulo}</option>)}</select></Campo>
      {f.col && !f.cortar && <Campo etiqueta="Lugares ya usados de la plancha" ayuda="Si ya despegaste algunas, se empieza después de esas."><input inputMode="numeric" value={usadas} onChange={e => setUsadas(e.target.value)} placeholder="0" /></Campo>}
      {lista.length > 1 && <div className="opciones"><button type="button" onClick={() => todas(() => 1)}>{deLugares ? 'Una por lugar' : 'Una por repuesto'}</button>{!deLugares && <button type="button" onClick={() => todas(p => Math.max(0, Math.round(Number(p.quantity) || 0)))}>Una por unidad</button>}<button type="button" onClick={() => todas(() => 0)}>Ninguna</button></div>}
      <div className="lista et-lista">{lista.map(p => <div className="fila" key={p.id}><span className="medio"><span className="t">{p.name}</span><span className="d">{[p.etiqueta, p.location].filter(Boolean).join(', ')}</span></span><Contador valor={cant[p.id]} cambiar={n => setCant({ ...cant, [p.id]: n })} etiqueta={`etiquetas de ${p.name}`} /></div>)}</div>
      {portatil ? <SalidaPortatil items={listo ? lista.filter(p => cant[p.id] > 0).map(p => itemDe(p, cant[p.id])) : []} total={total} /> : <>
      <button type="button" className="btn primario" disabled={!listo || !total} onClick={imprimir}><Printer />{total === 1 ? 'Imprimir 1 etiqueta' : `Imprimir ${total} etiquetas`}</button>
      <p className="suave chica">En la ventana de imprimir, dejá la escala en 100% y los márgenes en ninguno.</p></>}
    </div>
  );
}

function MuestraPortatil({ p }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    if (!p) return;
    let vivo = true;
    dibujar([itemDe(p, 1)], 2).then(c => vivo && setSrc(c.toDataURL()), console.error);
    return () => { vivo = false; };
  }, [p]);
  return <div className="et-muestra portatil">{src && <img src={src} alt={`Etiqueta de ${p?.name || 'muestra'}`} />}</div>;
}

const AVISO = { apagado: 'El equipo de la impresora está apagado.', 'sin impresora': 'La impresora está apagada. Prendela y en menos de un minuto la podés usar desde acá.' };

// Si el equipo del taller está listo, la etiqueta sale sola. Si no, se pasa a la aplicación de la impresora.
function SalidaPortatil({ items, total }) {
  const impresiones = useDato('impresiones'), equipo = useEquipo(impresiones);
  const [pedido, setPedido] = useState('');
  const x = impresiones.find(i => i.id === pedido), directo = equipo === 'listo', cuantas = total === 1 ? '1 etiqueta' : `${total} etiquetas`;
  const larga = total > TOPE_COMPARTIR;
  const pasar = async () => {
    try { await compartir(items); } catch (e) { console.error(e); avisar('No se pudo compartir la etiqueta. Probá de nuevo.', 'error'); }
  };
  return (
    <>
      {x && <div className={`alerta ${x.estado === 'error' ? 'mal' : x.estado === 'lista' ? 'hecho' : 'calma'}`} role="status">{x.estado === 'error' ? <><span>{x.error}</span><Boton className="btn chico" alTocar={() => reintentar(x.id)}>Reintentar</Boton></> : x.estado === 'lista' ? 'Listo, ya salió.' : x.estado === 'imprimiendo' ? 'Imprimiendo…' : 'Mandada a la impresora…'}</div>}
      {directo && <Boton className="btn primario" disabled={!items.length || ['espera', 'imprimiendo'].includes(x?.estado) || undefined} alTocar={() => pedirImpresion(items)} luego={setPedido}><Printer />Imprimir {cuantas}</Boton>}
      {!directo && AVISO[equipo] && <p className="suave chica">{AVISO[equipo]}</p>}
      <Boton className={directo ? 'btn' : 'btn primario'} disabled={!items.length || larga || undefined} alTocar={pasar}><Share />{directo ? 'Pasar a Fun Print' : `Pasar ${cuantas} a Fun Print`}</Boton>
      <p className="suave chica">{larga ? `A Fun Print se pueden pasar hasta ${TOPE_COMPARTIR} etiquetas por vez.` : 'Al compartir, elegí Fun Print. Si no aparece en la lista, tocá «Guardar imagen» y abrila desde Fun Print.'}</p>
    </>
  );
}
