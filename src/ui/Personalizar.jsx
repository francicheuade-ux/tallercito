import { useState } from 'react';
import { ChevronRight, Plus } from 'lucide-react';
import { leer, useDato } from '../nucleo/almacen';
import { guardarTaller } from '../nucleo/acciones';
import { ABAJO, DIAS, EJEMPLO, LISTAS, MENSAJES, PRESUPUESTO, conPresupuesto, dias, lista, mensaje, modeloDe } from '../nucleo/config';
import { modelos } from '../nucleo/diseno';
import { verPresupuesto } from '../nucleo/imprimir';
import { Campo, Hoja } from './piezas';
import { hacer } from './avisos';
import { ir } from './ruta';

const guardar = cambios => guardarTaller({ ...leer().config.tallerConfig, ...cambios });
const PARTES = [
  { id: 'modelos', titulo: 'Modelos de presupuesto', detalle: 'Diseñá la hoja para cada tipo de cliente', ver: Modelos },
  { id: 'presupuesto', titulo: 'Textos de los presupuestos', detalle: 'Validez, forma de pago, garantía, textos y color', ver: FormPresupuesto },
  { id: 'mensajes', titulo: 'Mensajes de WhatsApp', detalle: 'Lo que se escribe solo en cada aviso', ver: Mensajes },
  { id: 'listas', titulo: 'Listas', detalle: 'Formas de pago, gastos, control del auto', ver: Listas },
  { id: 'plazos', titulo: 'Plazos y avisos', detalle: 'Cuántos días esperar antes de avisarte', ver: Plazos },
  { id: 'etiquetas', titulo: 'Etiquetas del stock', detalle: 'Qué sale abajo del código', ver: Etiquetas },
];

export default function Personalizar() {
  const [abierta, setAbierta] = useState('');
  const parte = PARTES.find(p => p.id === abierta), Ver = parte?.ver, cerrar = () => setAbierta('');
  return (
    <section className="panel">
      <h2>A tu manera</h2>
      <div className="lista">{PARTES.map(p => <button className="fila" key={p.id} onClick={() => setAbierta(p.id)}><span className="medio"><span className="t">{p.titulo}</span><span className="d">{p.detalle}</span></span><ChevronRight aria-hidden /></button>)}</div>
      <Hoja abierta={!!parte} cerrar={cerrar} titulo={parte?.titulo} ancha>{Ver && <Ver cerrar={cerrar} />}</Hoja>
    </section>
  );
}

function Modelos() {
  useDato('config');
  return (
    <div className="formulario">
      <div className="lista">{modelos().map(x => <button className="fila" key={x.id} onClick={() => ir('modelo', x.id)}><span className="medio"><span className="t">{x.nombre}</span><span className="d">{{ organismo: 'Sale elegido con municipalidades y organismos', particular: 'Sale elegido con los demás clientes' }[x.para] || 'Lo elegís en cada presupuesto'}</span></span><ChevronRight aria-hidden /></button>)}</div>
      <button className="btn gris" onClick={() => ir('modelo', 'nuevo')}><Plus />Modelo nuevo</button>
    </div>
  );
}

const MUESTRA = { budgetNumber: 12, date: new Date().toISOString(), clientName: 'Laura Pérez', vehicle: 'Fiat Cronos 2022', plate: 'AF100BC', description: 'Cambio de pastillas de freno', partsUsed: [{ name: 'Pastillas de freno', qty: 1, cost: 45000 }], laborCost: 40000 };

function FormPresupuesto({ cerrar }) {
  const t = useDato('config').tallerConfig || {};
  const [f, setF] = useState(() => ({ ...PRESUPUESTO, ...t.presupuesto }));
  const pon = k => e => setF({ ...f, [k]: e.target.value });
  const enviar = async e => {
    e.preventDefault();
    const limpio = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, String(v).trim()]));
    if (await hacer(() => guardar({ presupuesto: limpio }), 'Presupuestos actualizados')) cerrar();
  };
  return (
    <form className="formulario" onSubmit={enviar}>
      <p className="suave chica">Lo que dejes vacío no aparece.</p>
      <Campo etiqueta="Validez, en días" ayuda="Se imprime la fecha hasta la que vale."><input inputMode="numeric" pattern="\d{0,3}" value={f.validez} onChange={pon('validez')} placeholder="15" /></Campo>
      <Campo etiqueta="Forma de pago"><input value={f.pago} onChange={pon('pago')} maxLength={200} placeholder="50% al aprobar y el resto al retirar" /></Campo>
      <Campo etiqueta="Garantía"><input value={f.garantia} onChange={pon('garantia')} maxLength={200} placeholder="90 días en mano de obra" /></Campo>
      <Campo etiqueta="Otras aclaraciones"><textarea value={f.notas} onChange={pon('notas')} maxLength={600} rows={3} /></Campo>
      <Campo etiqueta="Texto debajo del total"><input value={f.pie} onChange={pon('pie')} maxLength={200} /></Campo>
      <div className="par abajo"><Campo etiqueta="Nombre de la mano de obra"><input value={f.mano} onChange={pon('mano')} maxLength={40} placeholder={PRESUPUESTO.mano} /></Campo><Campo etiqueta="Debajo de la firma"><input value={f.firma} onChange={pon('firma')} maxLength={40} /></Campo></div>
      <Campo etiqueta="Color del título y las líneas"><input type="color" value={f.color} onChange={pon('color')} /></Campo>
      <div className="muestra-papel"><iframe title="Así se imprime" sandbox="" tabIndex={-1} srcDoc={verPresupuesto(MUESTRA, t.empresas?.[0] || { nombre: t.nombre }, conPresupuesto(f))} /></div>
      <button className="btn primario">Guardar</button>
    </form>
  );
}

function Mensajes() {
  useDato('config');
  const [id, setId] = useState('');
  if (id) return <FormMensaje id={id} volver={() => setId('')} />;
  return <div className="lista">{Object.entries(MENSAJES).map(([k, m]) => <button className="fila" key={k} onClick={() => setId(k)}><span className="medio"><span className="t">{m.titulo}</span><span className="d recorte-2">{mensaje(k, EJEMPLO)}</span></span><ChevronRight aria-hidden /></button>)}</div>;
}

function FormMensaje({ id, volver }) {
  const m = MENSAJES[id], [texto, setTexto] = useState(modeloDe(id));
  const enviar = async e => {
    e.preventDefault();
    const { [id]: _viejo, ...otros } = leer().config.tallerConfig?.mensajes || {}, t = texto.trim();
    if (await hacer(() => guardar({ mensajes: t && t !== m.de ? { ...otros, [id]: t } : otros }), 'Mensaje guardado')) volver();
  };
  const sumar = v => setTexto(`${texto}${/\s$/.test(texto) || !texto ? '' : ' '}{${v}}`);
  return (
    <form className="formulario" onSubmit={enviar}>
      <Campo etiqueta={m.titulo} ayuda="Lo que está entre llaves se completa solo."><textarea value={texto} onChange={e => setTexto(e.target.value)} rows={6} maxLength={1200} /></Campo>
      <div className="opciones" role="group" aria-label="Sumar un dato">{m.vars.map(v => <button type="button" key={v} onClick={() => sumar(v)}>{`{${v}}`}</button>)}</div>
      <div><h3 className="grupo-titulo">Así le llega</h3><p className="nota-caja" style={{ overflowWrap: 'anywhere' }}>{mensaje(id, EJEMPLO, texto.trim() || m.de)}</p></div>
      <button className="btn primario">Guardar</button>
      {texto.trim() !== m.de && <button type="button" className="enlace" onClick={() => setTexto(m.de)}>Volver al texto original</button>}
      <button type="button" className="btn" onClick={volver}>Ver los otros mensajes</button>
    </form>
  );
}

function Listas({ cerrar }) {
  const [f, setF] = useState(() => Object.fromEntries(Object.keys(LISTAS).map(k => [k, lista(k).join('\n')])));
  const enviar = async e => {
    e.preventDefault();
    const listas = {};
    Object.entries(f).forEach(([k, t]) => { const l = [...new Set(t.split('\n').map(x => x.trim()).filter(Boolean))]; if (l.length && l.join('\n') !== LISTAS[k].de.join('\n')) listas[k] = l; });
    if (await hacer(() => guardar({ listas }), 'Listas guardadas')) cerrar();
  };
  return (
    <form className="formulario" onSubmit={enviar}>
      <p className="suave chica">Una opción por renglón. Si dejás una lista vacía, vuelve la original.</p>
      {Object.entries(LISTAS).map(([k, l]) => <Campo key={k} etiqueta={l.titulo}><textarea value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} rows={Math.min(9, f[k].split('\n').length + 1)} /></Campo>)}
      <button className="btn primario">Guardar</button>
    </form>
  );
}

function Plazos({ cerrar }) {
  const [f, setF] = useState(() => Object.fromEntries(Object.keys(DIAS).map(k => [k, String(dias(k))])));
  const enviar = async e => {
    e.preventDefault();
    if (await hacer(() => guardar({ dias: Object.fromEntries(Object.entries(f).filter(([, v]) => v !== '').map(([k, v]) => [k, Number(v)])) }), 'Plazos guardados')) cerrar();
  };
  return (
    <form className="formulario" onSubmit={enviar}>
      {Object.entries(DIAS).map(([k, d]) => <Campo key={k} etiqueta={d.titulo} ayuda={d.ayuda}><input inputMode="numeric" pattern="\d{0,3}" value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} placeholder={String(d.de)} /></Campo>)}
      <p className="suave chica">Cada cuántos kilómetros o meses va el service se cambia en la agenda.</p>
      <button className="btn primario">Guardar</button>
    </form>
  );
}

function Etiquetas({ cerrar }) {
  const ahora = useDato('config').tallerConfig?.etiquetaAbajo || 'lugar';
  return (
    <div className="formulario">
      <p className="suave">El QR, el nombre y el código salen siempre. Abajo del código:</p>
      <div className="opciones" role="group" aria-label="Qué sale abajo del código">{ABAJO.map(a => <button type="button" key={a.id} aria-pressed={ahora === a.id} onClick={async () => { if (await hacer(() => guardar({ etiquetaAbajo: a.id }), 'Etiquetas actualizadas')) cerrar(); }}>{a.titulo}</button>)}</div>
    </div>
  );
}
