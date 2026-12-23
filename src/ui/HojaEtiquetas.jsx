import { useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { asegurarEtiquetas } from '../nucleo/acciones';
import { FORMATOS, prepararQR, verEtiqueta, imprimirEtiquetas } from '../nucleo/etiquetas';
import { Hoja, Campo, Contador } from './piezas';
import { avisar } from './avisos';

// pedido: [{ id, n }] repuestos y cuántas etiquetas de cada uno.
export default function HojaEtiquetas({ pedido, cerrar }) {
  return <Hoja abierta={!!pedido} cerrar={cerrar} titulo="Imprimir etiquetas">{pedido && <Armar pedido={pedido} />}</Hoja>;
}

const guardado = () => { try { return localStorage.getItem('tm_etiqueta'); } catch { return null; } };

function Armar({ pedido }) {
  const inventory = useDato('inventory');
  const [cant, setCant] = useState(() => Object.fromEntries(pedido.map(x => [x.id, x.n])));
  const [formato, setFormato] = useState(() => (FORMATOS.find(f => f.id === guardado()) || FORMATOS[0]).id);
  const [usadas, setUsadas] = useState('');
  const [listos, setListos] = useState('');
  const f = FORMATOS.find(x => x.id === formato);
  const lista = pedido.map(x => inventory.find(p => p.id === x.id)).filter(Boolean);
  const codigos = lista.every(p => p.etiqueta) ? lista.map(p => p.etiqueta).join(' ') : '';
  const total = lista.reduce((s, p) => s + cant[p.id], 0);
  const lugar = f.col && !f.cortar ? Math.min(f.col * f.fil - 1, Math.max(0, parseInt(usadas, 10) || 0)) : 0;

  // Los que todavía no tienen código propio lo reciben acá.
  useEffect(() => { asegurarEtiquetas(pedido.map(x => x.id)).catch(e => { console.error(e); avisar('No se pudieron crear los códigos. Revisá la conexión.', 'error'); }); }, [pedido]);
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
  if (!muestra) return <p className="suave">Estos repuestos ya no están en el stock.</p>;
  return (
    <div className="formulario">
      <div className="et-muestra" style={{ height: `calc(${f.alto}mm + 24px)` }}>{listo && <iframe title="Muestra de la etiqueta" srcDoc={verEtiqueta(muestra, f)} style={{ width: `${f.ancho}mm`, height: `${f.alto}mm` }} />}</div>
      <Campo etiqueta="Papel" ayuda={f.detalle}><select value={formato} onChange={e => elegir(e.target.value)}>{FORMATOS.map(x => <option key={x.id} value={x.id}>{x.titulo}</option>)}</select></Campo>
      {f.col && !f.cortar && <Campo etiqueta="Lugares ya usados de la plancha" ayuda="Si ya despegaste algunas, se empieza después de esas."><input inputMode="numeric" value={usadas} onChange={e => setUsadas(e.target.value)} placeholder="0" /></Campo>}
      {lista.length > 1 && <div className="opciones"><button type="button" onClick={() => todas(() => 1)}>Una por repuesto</button><button type="button" onClick={() => todas(p => Math.max(0, Math.round(Number(p.quantity) || 0)))}>Una por unidad</button><button type="button" onClick={() => todas(() => 0)}>Ninguna</button></div>}
      <div className="lista et-lista">{lista.map(p => <div className="fila" key={p.id}><span className="medio"><span className="t">{p.name}</span><span className="d">{[p.etiqueta, p.location].filter(Boolean).join(', ')}</span></span><Contador valor={cant[p.id]} cambiar={n => setCant({ ...cant, [p.id]: n })} etiqueta={`etiquetas de ${p.name}`} /></div>)}</div>
      <button type="button" className="btn primario" disabled={!listo || !total} onClick={imprimir}><Printer />{total === 1 ? 'Imprimir 1 etiqueta' : `Imprimir ${total} etiquetas`}</button>
      <p className="suave chica">En la ventana de imprimir, dejá la escala en 100% y los márgenes en ninguno.</p>
    </div>
  );
}
