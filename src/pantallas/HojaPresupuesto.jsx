import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import { leer, useDato } from '../nucleo/almacen';
import { actualizarPresupuesto, guardarTaller } from '../nucleo/acciones';
import { presupuestoCfg } from '../nucleo/config';
import { BLOQUES, DATOS, DETALLES, conTexto, crudoDe, deFabrica, disenoDe, mismaHoja, modelos, paraGuardar, textoDe } from '../nucleo/diseno';
import { esAdmin, hoyISO, precioFijoDe } from '../nucleo/reglas';
import { Cabecera, Campo, Confirmar, Hoja, Pestanas, Vacio } from '../ui/piezas';
import HojaViva from '../ui/HojaViva';
import { avisar, hacer } from '../ui/avisos';
import { reemplazar, useCompu, volver } from '../ui/ruta';

const muestra = para => ({ budgetNumber: '0012', date: hoyISO(), vehicle: 'Toyota Hilux 2.4', plate: 'AF100BC', partsUsed: [{ name: 'Lámpara de baliza', qty: 2, cost: 12000 }, { name: 'Cable 1,5 mm', qty: 10, cost: 1100 }], laborCost: 65000, description: 'Reparación de la instalación eléctrica de balizas.',
  ...(para === 'particular' ? { clientName: 'Laura Pérez' } : { clientName: 'Municipalidad de Ejemplo', dependencia: 'Obras Públicas', interno: '27' }) });
const guardarModelos = lista => guardarTaller({ ...leer().config.tallerConfig, modelosPresupuesto: lista });
const guardarModelo = m => { const g = leer().config.tallerConfig?.modelosPresupuesto || []; return guardarModelos(g.some(x => x.id === m.id) ? g.map(x => (x.id === m.id ? m : x)) : [...g, m]); };
const soloHoja = ({ detalle, color, textos, bloques }) => ({ detalle, color: color || '', textos: textos || {}, bloques: bloques.map(({ id, ver }) => ({ id, ver })) });

// La misma pantalla sirve para la hoja de un presupuesto (id) y para un modelo (modelo).
export default function HojaPresupuesto({ id, modelo, desde }) {
  const b = useDato('budgets').find(x => x.id === id);
  const m = modelo && (modelo === 'nuevo' ? { ...(modelos().find(x => x.id === desde) || modelos()[0]), id: '', nombre: '', para: '' } : modelos().find(x => x.id === modelo));
  if (!b && !m) return <Vacio titulo={modelo ? 'Este modelo ya no existe' : 'Este presupuesto ya no existe'}><button className="btn" onClick={() => reemplazar(modelo ? 'ajustes' : 'presupuestos')}>Volver</button></Vacio>;
  return <Editor b={b || muestra(m.para)} m={m} />;
}

function Editor({ b, m }) {
  const taller = useDato('config').tallerConfig || {}, admin = esAdmin(useDato('sesion')), compu = useCompu();
  const [d, setD] = useState(() => (m ? { ...m, modelo: m.id } : disenoDe(b)));
  const [desc, setDesc] = useState(b.description || '');
  const [nombre, setNombre] = useState(m?.nombre || '');
  const [otros, setOtros] = useState({}); // Lo cambiado en cada modelo, por si se prueba otro y se vuelve.
  const [abierto, setAbierto] = useState(''), [texto, setTexto] = useState(null), [ocupado, setOcupado] = useState(false);
  const actual = { ...b, description: desc }, empresa = (taller.empresas || []).find(e => e.id === b.empresaId) || taller.empresas?.[0] || { nombre: taller.nombre };
  const propios = d.bloques.filter(x => !BLOQUES[x.id]);
  const nombreDe = k => BLOQUES[k] || `Texto ${propios.findIndex(x => x.id === k) + 1}`;

  const escribir = (k, t) => { if (k === 'desc') setDesc(t.replace(/\u00a0/g, ' ').trim()); else setD(x => conTexto(x, k, t, actual)); };
  const abrirTexto = k => { setAbierto(''); setTexto({ k, t: k === 'desc' ? desc : (m && k !== 'libre' ? crudoDe : textoDe)(k, actual, d) }); };
  const elegir = x => {
    if (x.id === d.modelo) return;
    setOtros({ ...otros, [d.modelo]: d });
    setD(otros[x.id] || { ...soloHoja(x), modelo: x.id });
  };
  const mover = (i, paso) => { const l = [...d.bloques]; [l[i], l[i + paso]] = [l[i + paso], l[i]]; setD({ ...d, bloques: l }); };
  const sumar = () => {
    const k = `t${Date.now()}`, i = d.bloques.findIndex(x => x.id === 'tot');
    setD({ ...d, bloques: [...d.bloques.slice(0, i), { id: k, ver: true }, ...d.bloques.slice(i)], textos: { ...d.textos, [k]: '' } });
    setAbierto(''); setTexto({ k, t: '' });
  };
  const quitar = k => { const { [k]: _t, ...textos } = d.textos; setD({ ...d, textos, bloques: d.bloques.filter(x => x.id !== k) }); };

  const guardar = async () => {
    if (m && !nombre.trim()) { avisar('Ponele un nombre al modelo', 'error'); setAbierto('opciones'); return; }
    if (!m && !desc.trim()) { avisar('El trabajo no puede quedar vacío', 'error'); return; }
    setOcupado(true);
    const ok = await hacer(async () => {
      if (m) await guardarModelo({ id: m.id || `m${Date.now()}`, nombre: nombre.trim(), para: m.para || '', ...soloHoja(d) });
      else await actualizarPresupuesto(b.id, { diseno: paraGuardar(d, b), showDetail: d.detalle === 'todo', ...(desc !== (b.description || '') ? { description: desc } : {}) });
      return true;
    }, m ? 'Modelo guardado' : 'Hoja guardada');
    setOcupado(false);
    if (ok) volver(...(m ? ['ajustes'] : ['presupuesto', b.id]));
  };

  const opciones = (
    <div className="formulario">
      {m ? <Campo etiqueta="Nombre del modelo"><input value={nombre} onChange={e => setNombre(e.target.value)} maxLength={40} placeholder="Hospital, Policía…" /></Campo>
        : <div className="campo"><span className="etiqueta">Modelo</span><div className="opciones" role="group" aria-label="Modelo">{modelos().map(x => <button type="button" key={x.id} aria-pressed={d.modelo === x.id} onClick={() => elegir(x)}>{x.nombre}</button>)}</div></div>}
      <div className="campo"><span className="etiqueta">Detalle</span><Pestanas etiqueta="Detalle" valor={d.detalle} cambiar={detalle => setD({ ...d, detalle })} opciones={DETALLES} />{b && precioFijoDe(b) > 0 && d.detalle === 'todo' && <span className="ayuda">Este presupuesto tiene un solo precio: sale el total, sin precio en cada cosa.</span>}</div>
      <Campo etiqueta="Color"><input type="color" value={d.color || presupuestoCfg().color} onChange={e => setD({ ...d, color: e.target.value })} /></Campo>
      <div>
        <h3 className="titulo-bloques">Bloques de la hoja</h3>
        <ul className="bloques">{d.bloques.map((x, i) => (
          <li key={x.id}>
            <label className="interruptor"><input type="checkbox" checked={x.ver} onChange={e => setD({ ...d, bloques: d.bloques.map(y => (y.id === x.id ? { ...y, ver: e.target.checked } : y)) })} /><span>{nombreDe(x.id)}</span></label>
            {!BLOQUES[x.id] && <button type="button" className="icono-btn" onClick={() => quitar(x.id)} aria-label={`Borrar ${nombreDe(x.id)}`}><Trash2 /></button>}
            <button type="button" className="icono-btn" disabled={!i} onClick={() => mover(i, -1)} aria-label={`Subir ${nombreDe(x.id)}`}><ArrowUp /></button>
            <button type="button" className="icono-btn" disabled={i === d.bloques.length - 1} onClick={() => mover(i, 1)} aria-label={`Bajar ${nombreDe(x.id)}`}><ArrowDown /></button>
          </li>
        ))}</ul>
      </div>
      <button type="button" className="btn gris" onClick={sumar}><Plus />Agregar un texto</button>
      {!m && admin && <button type="button" className="btn" onClick={() => setAbierto('modelo')}>Guardar como modelo</button>}
      {m && deFabrica(m.id) && !mismaHoja(deFabrica(m.id), d) && <button type="button" className="enlace" onClick={() => setD({ ...soloHoja(deFabrica(m.id)), modelo: m.id })}>Volver al modelo original</button>}
      {m?.id && !deFabrica(m.id) && <button type="button" className="enlace rojo" onClick={() => setAbierto('borrar')}><Trash2 />Borrar modelo</button>}
    </div>
  );

  const botonGuardar = <button type="button" className="btn primario" disabled={ocupado} onClick={guardar}>{ocupado ? 'Guardando…' : 'Guardar'}</button>;

  return (
    <div className="disenar">
      <Cabecera titulo={m ? (m.id ? `Modelo ${m.nombre}` : 'Modelo nuevo') : 'Cambiar la hoja'} atras={m ? ['ajustes'] : ['presupuesto', b.id]}>{compu && botonGuardar}</Cabecera>
      <div className="disenar-cuerpo">
        {compu && <section className="panel">{opciones}</section>}
        <div className="pila">
          <p className="suave chica">{m ? 'Los datos son de muestra: en cada presupuesto se ponen los del cliente.' : 'Los repuestos y los precios se cambian en Editar.'} {compu ? 'Escribí directo sobre los textos marcados.' : 'Tocá un texto marcado para cambiarlo.'}</p>
          <HojaViva b={actual} empresa={empresa} d={d} alEscribir={escribir} alTocar={abrirTexto} />
        </div>
      </div>
      {!compu && <div className="guardar"><button type="button" className="btn gris" onClick={() => setAbierto('opciones')}><SlidersHorizontal />Opciones</button>{botonGuardar}</div>}

      <Hoja abierta={!compu && abierto === 'opciones'} cerrar={() => setAbierto(x => (x === 'opciones' ? '' : x))} titulo="Opciones de la hoja">{opciones}</Hoja>
      <Hoja abierta={!!texto} cerrar={() => setTexto(null)} titulo={texto ? { titulo: 'Título', libre: 'Detalle' }[texto.k] || nombreDe(texto.k) : ''}>
        {texto && <form className="formulario" onSubmit={e => { e.preventDefault(); escribir(texto.k, texto.t); setTexto(null); }}>
          <Campo etiqueta="Texto" ayuda={m ? 'Lo que está entre llaves se completa solo.' : ''}><textarea autoFocus rows={6} value={texto.t} onChange={e => setTexto({ ...texto, t: e.target.value })} /></Campo>
          {m && texto.k !== 'desc' && <div className="opciones" role="group" aria-label="Sumar un dato">{Object.entries(DATOS).map(([k, t]) => <button type="button" key={k} onClick={() => setTexto({ ...texto, t: `${texto.t}${!texto.t || /\s$/.test(texto.t) ? '' : ' '}{${k}}` })}>{t}</button>)}</div>}
          <button className="btn primario">Listo</button>
        </form>}
      </Hoja>
      <Hoja abierta={abierto === 'modelo'} cerrar={() => setAbierto('')} titulo="Guardar como modelo"><ComoModelo d={d} cerrar={() => setAbierto('')} alGuardar={x => setD({ ...d, modelo: x })} /></Hoja>
      {m && <Confirmar abierta={abierto === 'borrar'} cerrar={() => setAbierto('')} titulo="¿Borrar este modelo?" texto="Los presupuestos que lo usan pasan a verse con el modelo común." boton="Borrar" accion={() => guardarModelos((leer().config.tallerConfig?.modelosPresupuesto || []).filter(x => x.id !== m.id))} exito="Modelo borrado" luego={() => reemplazar('ajustes')} />}
    </div>
  );
}

function ComoModelo({ d, cerrar, alGuardar }) {
  const [nombre, setNombre] = useState('');
  const mandar = async (x, aviso) => { if (await hacer(() => guardarModelo(x), aviso)) { alGuardar(x.id); cerrar(); } };
  return (
    <form className="formulario" onSubmit={e => { e.preventDefault(); if (!nombre.trim()) { avisar('Ponele un nombre al modelo', 'error'); return; } mandar({ id: `m${Date.now()}`, nombre: nombre.trim(), para: '', ...soloHoja(d) }, 'Modelo guardado'); }}>
      <Campo etiqueta="Nombre del modelo nuevo"><input value={nombre} onChange={e => setNombre(e.target.value)} maxLength={40} placeholder="Hospital, Policía…" /></Campo>
      <button className="btn primario">Guardar modelo nuevo</button>
      <div className="campo"><span className="etiqueta">O cambiar uno que ya tenés</span>
        <div className="opciones">{modelos().map(x => <button type="button" key={x.id} onClick={() => mandar({ id: x.id, nombre: x.nombre, para: x.para || '', ...soloHoja(d) }, `Modelo ${x.nombre} cambiado`)}>{x.nombre}</button>)}</div></div>
    </form>
  );
}
