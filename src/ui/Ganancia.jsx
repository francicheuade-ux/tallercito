import { useState } from 'react';
import { useDato } from '../nucleo/almacen';
import { guardarCostos, guardarTaller } from '../nucleo/acciones';
import { num, plata } from '../nucleo/reglas';
import { gananciaDe, gananciaDelMes, horasDe } from '../nucleo/ganancia';
import { horasTxt } from '../nucleo/proceso';
import { Campo, Hoja, Plata } from './piezas';
import { hacer } from './avisos';
import { ir } from './ruta';

const pct = n => `${Math.round(n)}%`;
const Monto = ({ x }) => <>{!x.completa && 'hasta '}{plata(x.queda)}</>;
const useCostos = () => ({ inventory: useDato('inventory'), purchases: useDato('purchases'), config: useDato('config').tallerConfig || {} });

export function CostoHora() {
  const t = useDato('config').tallerConfig || {};
  const [v, setV] = useState(t.costoHora ? String(t.costoHora) : '');
  return (
    <form className="formulario" onSubmit={e => { e.preventDefault(); hacer(() => guardarTaller({ ...t, costoHora: num(v) }), 'Costo guardado'); }}>
      <Campo etiqueta="Cuánto te cuesta una hora de taller" ayuda="Sumá sueldos fijos, alquiler y luz del mes, y dividilo por las horas que se trabajan. Las comisiones no: se descuentan solas."><span className="con-boton"><Plata valor={v} cambiar={setV} /><button className="btn" disabled={num(v) === num(t.costoHora)}>Guardar</button></span></Campo>
    </form>
  );
}

// ── Dentro de la orden: solo lo ve el administrador ──
export function PanelGanancia({ r }) {
  const d = useCostos(), [abierta, setAbierta] = useState(false);
  const g = gananciaDe(r, d);
  if (!g.cobrado) return null;
  const falta = [g.sinCosto.length && (g.sinCosto.length === 1 ? `el costo de ${g.sinCosto[0]}` : `el costo de ${g.sinCosto.length} repuestos`), g.sinHoras && 'las horas', g.sinCostoHora && 'cuánto te cuesta la hora'].filter(Boolean);
  return (
    <section className="panel">
      <div className="titulo-panel"><h2>Ganancia</h2><button className="enlace" onClick={() => setAbierta(true)}>{falta.length ? 'Completar' : 'Cambiar'}</button></div>
      <div className="renglones">
        <div><span>Cobrás, sin IVA</span><span>{plata(g.neto)}</span></div>
        {g.repuestos > 0 && <div><span>Repuestos</span><span>{plata(-g.repuestos)}</span></div>}
        {g.mano > 0 && <div><span>{horasTxt(g.horas * 60)} de taller</span><span>{plata(-g.mano)}</span></div>}
        {g.comision > 0 && <div><span>Comisión de {r.mecanico}</span><span>{plata(-g.comision)}</span></div>}
        <div className="total"><span>Te queda<span className="d">{pct(g.margen)} de lo que cobrás</span></span><span className={g.queda < 0 ? 'negativo' : ''}><Monto x={g} /></span></div>
      </div>
      {falta.length > 0 && <p className="suave chica nota-fuente">Falta cargar {falta.join(', ').replace(/, ([^,]*)$/, ' y $1')}. La ganancia real es menor.</p>}
      <Hoja abierta={abierta} cerrar={() => setAbierta(false)} titulo="Lo que te costó">{abierta && <><FormCostos r={r} d={d} cerrar={() => setAbierta(false)} />{g.sinCostoHora && <><hr className="corte" /><CostoHora /></>}</>}</Hoja>
    </section>
  );
}

function FormCostos({ r, d, cerrar }) {
  const parts = r.partsUsed || [];
  const [costos, setCostos] = useState(parts.map(it => { const c = num(it.compra) || Number(d.inventory.find(p => p.id === it.id)?.cost) || 0; return c ? String(c) : ''; }));
  const [horas, setHoras] = useState(horasDe(r) >= 1 / 60 ? String(Math.round(horasDe(r) * 100) / 100).replace('.', ',') : '');
  const [inicial] = useState(horas);
  return (
    <form className="formulario" onSubmit={async e => { e.preventDefault(); if (await hacer(() => guardarCostos(r.id, { partsUsed: parts.map((it, i) => ({ ...it, compra: num(costos[i]) })), ...(horas !== inicial ? { horas: num(horas) } : {}) }), 'Costos guardados')) cerrar(); }}>
      {parts.map((it, i) => <Campo key={i} etiqueta={it.name} ayuda={Number(it.qty) !== 1 ? `Por unidad, con IVA. Usaste ${it.qty}.` : 'Con IVA'}><Plata valor={costos[i]} cambiar={v => setCostos(costos.map((c, j) => (j === i ? v : c)))} /></Campo>)}
      <Campo etiqueta="Horas de trabajo" ayuda="Salen del reloj de la orden. Si no lo usaste, ponelas a mano."><input inputMode="decimal" value={horas} onChange={e => setHoras(e.target.value)} placeholder="2,5" /></Campo>
      <button className="btn primario">Guardar</button>
    </form>
  );
}

// ── El mes completo, en Plata ──
export function GananciaMes({ mes }) {
  const d = useCostos();
  const x = gananciaDelMes({ ...d, repairs: useDato('repairs'), clients: useDato('clients'), mes });
  if (!x.filas.length) return null;
  const grupos = [['Municipalidad y organismos', x.organismos], ['Particulares', x.particulares]].filter(([, g]) => g.n);
  return (
    <>
      <div className="cifras" style={{ margin: 0 }}><div><span>Te quedó</span><b className={x.todo.queda < 0 ? 'negativo' : ''}><Monto x={x.todo} /></b></div><div><span>De lo cobrado sin IVA</span><b>{pct(x.todo.margen)}</b></div>{x.todo.horas >= 1 && <div><span>Por hora trabajada</span><b>{plata(x.todo.queda / x.todo.horas)}</b></div>}</div>
      {!num(d.config.costoHora) && <section className="panel"><CostoHora /></section>}
      {x.incompletas > 0 && <div className="alerta">{x.incompletas === 1 ? 'A un trabajo le falta' : `A ${x.incompletas} trabajos les falta`} el costo de algún repuesto o las horas. Donde dice «hasta», la ganancia real es menor.</div>}
      {grupos.length > 1 && <section className="panel"><h2>Quién te deja más</h2><div className="lista">{grupos.map(([n, g]) => <div className="fila" key={n}><span className="medio"><span className="t">{n}</span><span className="d">{g.n === 1 ? '1 trabajo' : `${g.n} trabajos`} por {plata(g.neto)} sin IVA</span></span><span className="fin"><Monto x={g} /><span className="d">{pct(g.margen)}</span></span></div>)}</div></section>}
      <section className="panel"><h2>Trabajo por trabajo</h2><div className="lista">{x.filas.map(f => <button className="fila" key={f.id} onClick={() => ir('orden', f.id)}><span className="medio"><span className="t">{(f.r.description || 'Sin descripción').split('\n')[0]}</span><span className="d">{[f.r.vehicle, f.r.clientName].filter(Boolean).join(', ')}</span></span><span className={`fin ${f.queda < 0 ? 'negativo' : ''}`}><Monto x={f} /><span className="d">{pct(f.margen)}</span></span></button>)}</div>
        <p className="suave chica nota-fuente">Descuenta el IVA de todas las ventas. No cuenta Ingresos Brutos ni otros impuestos.</p></section>
    </>
  );
}
