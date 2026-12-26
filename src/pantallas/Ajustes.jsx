import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { guardarTaller, guardarUsuario, borrarUsuario } from '../nucleo/acciones';
import { Cabecera, Campo, Hoja, Pestanas, Boton } from '../ui/piezas';
import { CostoHora } from '../ui/Ganancia';
import Personalizar from '../ui/Personalizar';
import PanelImpresora from '../ui/PanelImpresora';
import { num } from '../nucleo/reglas';
import { avisar, hacer } from '../ui/avisos';

export default function Ajustes() {
  const { tallerConfig: t = {}, tallerUsers: usuarios = [] } = useDato('config');
  const sesion = useDato('sesion');
  const [nombre, setNombre] = useState(t.nombre || '');
  const [empresa, setEmpresa] = useState(null);
  const [usuario, setUsuario] = useState(null);
  const empresas = t.empresas || [];
  const [mecanico, setMecanico] = useState(null);
  const mecanicos = t.mecanicos || [];
  return (
    <div className="angosta">
      <Cabecera titulo="Ajustes" />
      <div className="pila">
        <section className="panel"><form className="formulario" onSubmit={e => { e.preventDefault(); hacer(() => guardarTaller({ ...t, nombre: nombre.trim() }), 'Nombre guardado'); }}><Campo etiqueta="Nombre del taller"><span className="con-boton"><input value={nombre} onChange={e => setNombre(e.target.value)} required /><button className="btn" disabled={nombre === (t.nombre || '')}>Guardar</button></span></Campo></form></section>
        <section className="panel"><CostoHora /></section>
        <Personalizar />
        <PanelImpresora />
        <section className="panel"><div className="titulo-panel"><h2>Empresas</h2><button className="enlace" onClick={() => setEmpresa({})}><Plus />Agregar</button></div><p className="suave chica" style={{ marginBottom: 8 }}>Sus datos salen impresos en los presupuestos.</p>
          <div className="lista">{empresas.map(e => <button className="fila" key={e.id} onClick={() => setEmpresa(e)}><span className="medio"><span className="t">{e.nombre}</span><span className="d">{e.cuit ? `CUIT ${e.cuit}` : 'Sin CUIT'}</span></span></button>)}</div></section>
        <section className="panel"><div className="titulo-panel"><h2>Mecánicos</h2><button className="enlace" onClick={() => setMecanico({ i: -1 })}><Plus />Agregar</button></div>
          {mecanicos.length ? <div className="lista">{mecanicos.map((m, i) => <button className="fila" key={m.nombre} onClick={() => setMecanico({ ...m, i })}><span className="medio"><span className="t">{m.nombre}</span><span className="d">{num(m.comision) ? `Comisión ${m.comision}% de la mano de obra` : 'Sin comisión'}</span></span></button>)}</div> : <p className="suave">Cargá quiénes trabajan para asignarles autos y ver cuánto hizo cada uno.</p>}
          <label className="interruptor" style={{ marginTop: 12 }}><input type="checkbox" checked={!!t.mecanicoClave} onChange={e => hacer(() => guardarTaller({ ...t, mecanicoClave: e.target.checked }), e.target.checked ? 'Va a pedir la contraseña' : 'No pide contraseña')} />Pedir contraseña para salir del modo mecánico</label>
          <label className="interruptor"><input type="checkbox" checked={!!t.mecanicoPrecios} onChange={e => hacer(() => guardarTaller({ ...t, mecanicoPrecios: e.target.checked }), e.target.checked ? 'Se ven los precios' : 'Precios ocultos')} />Mostrar precios y cobros en el historial del modo mecánico</label></section>
        <section className="panel"><div className="titulo-panel"><h2>Usuarios</h2><button className="enlace" onClick={() => setUsuario({})}><Plus />Agregar</button></div>
          <div className="lista">{usuarios.map(u => <button className="fila" key={u.id} onClick={() => setUsuario(u)}><span className="medio"><span className="t">{u.name}</span><span className="d">{u.username}, {u.role === 'admin' ? 'administrador' : 'empleado'}{!u.clave && '. Conviene cambiar la contraseña'}</span></span></button>)}</div></section>
      </div>
      <Hoja abierta={!!empresa} cerrar={() => setEmpresa(null)} titulo="Empresa">{empresa && <FormEmpresa e={empresa} t={t} cerrar={() => setEmpresa(null)} />}</Hoja>
      <Hoja abierta={!!mecanico} cerrar={() => setMecanico(null)} titulo="Mecánico">{mecanico && <FormMecanico m={mecanico} t={t} cerrar={() => setMecanico(null)} />}</Hoja>
      <Hoja abierta={!!usuario} cerrar={() => setUsuario(null)} titulo={usuario?.id ? 'Usuario' : 'Nuevo usuario'}>{usuario && <FormUsuario u={usuario} usuarios={usuarios} yo={sesion.id} cerrar={() => setUsuario(null)} />}</Hoja>
    </div>
  );
}

function FormEmpresa({ e, t, cerrar }) {
  const empresas = t.empresas || [];
  const [f, setF] = useState({ nombre: '', cuit: '', direccion: '', telefono: '', email: '', iibb: '', inicio: '', logoUrl: '', showLogo: false, ...e });
  const pon = k => ev => setF({ ...f, [k]: ev.target.value });
  const guardar = lista => guardarTaller({ ...t, empresas: lista });
  const enviar = async ev => {
    ev.preventDefault();
    const nueva = { ...f, id: e.id || String(Date.now()) };
    if (await hacer(() => guardar(e.id ? empresas.map(x => (x.id === e.id ? nueva : x)) : [...empresas, nueva]), 'Empresa guardada')) cerrar();
  };
  return (
    <form className="formulario" onSubmit={enviar}>
      <Campo etiqueta="Nombre"><input value={f.nombre} onChange={pon('nombre')} required /></Campo>
      <div className="par"><Campo etiqueta="CUIT"><input value={f.cuit} onChange={pon('cuit')} inputMode="numeric" /></Campo><Campo etiqueta="Teléfono"><input type="tel" value={f.telefono} onChange={pon('telefono')} /></Campo></div>
      <Campo etiqueta="Dirección"><input value={f.direccion} onChange={pon('direccion')} /></Campo>
      <div className="par"><Campo etiqueta="Ingresos Brutos" ayuda="Para la factura"><input value={f.iibb} onChange={pon('iibb')} /></Campo><Campo etiqueta="Inicio de actividades"><input type="date" value={f.inicio} onChange={pon('inicio')} /></Campo></div>
      <Campo etiqueta="Email"><input type="email" value={f.email} onChange={pon('email')} /></Campo>
      <Campo etiqueta="Dirección web del logo"><input value={f.logoUrl} onChange={pon('logoUrl')} /></Campo>
      <label className="interruptor"><input type="checkbox" checked={!!f.showLogo} onChange={ev => setF({ ...f, showLogo: ev.target.checked })} />Imprimir el logo</label>
      <button className="btn primario">Guardar</button>
      {e.id && empresas.length > 1 && <Boton className="enlace rojo" alTocar={() => guardar(empresas.filter(x => x.id !== e.id))} exito="Empresa borrada" luego={cerrar}><Trash2 />Borrar empresa</Boton>}
    </form>
  );
}

function FormMecanico({ m, t, cerrar }) {
  const lista = t.mecanicos || [];
  const [f, setF] = useState({ nombre: m.nombre || '', comision: m.comision || '' });
  const guardar = mecanicos => guardarTaller({ ...t, mecanicos });
  const enviar = async e => {
    e.preventDefault();
    const nuevo = { nombre: f.nombre.trim(), comision: num(f.comision) };
    if (lista.some((x, i) => i !== m.i && x.nombre.toLowerCase() === nuevo.nombre.toLowerCase())) { avisar('Ya está cargado', 'error'); return; }
    if (await hacer(() => guardar(m.i >= 0 ? lista.map((x, i) => (i === m.i ? nuevo : x)) : [...lista, nuevo]), 'Mecánico guardado')) cerrar();
  };
  return (
    <form className="formulario" onSubmit={enviar}>
      <Campo etiqueta="Nombre"><input value={f.nombre} onChange={e => setF({ ...f, nombre: e.target.value })} required pattern=".*\S.*" /></Campo>
      <Campo etiqueta="Comisión sobre la mano de obra (%)" ayuda="Dejala vacía si cobra sueldo fijo."><input inputMode="decimal" value={f.comision} onChange={e => setF({ ...f, comision: e.target.value })} /></Campo>
      <button className="btn primario">Guardar</button>
      {m.i >= 0 && <Boton className="enlace rojo" alTocar={() => guardar(lista.filter((_, i) => i !== m.i))} exito="Mecánico borrado" luego={cerrar}><Trash2 />Borrar</Boton>}
    </form>
  );
}

function FormUsuario({ u, usuarios, yo, cerrar }) {
  const [f, setF] = useState({ name: u.name || '', username: u.username || '', role: u.role || 'empleado', claveNueva: '' });
  const pon = k => e => setF({ ...f, [k]: e.target.value });
  const unicoAdmin = u.role === 'admin' && usuarios.filter(x => x.role === 'admin').length === 1;
  const enviar = async e => {
    e.preventDefault();
    const username = f.username.trim();
    if (usuarios.some(x => x.id !== u.id && x.username?.toLowerCase() === username.toLowerCase())) { avisar('Ese usuario ya existe', 'error'); return; }
    if (unicoAdmin && f.role !== 'admin') { avisar('Tiene que quedar al menos un administrador', 'error'); return; }
    if (await hacer(() => guardarUsuario({ ...(u.id ? { id: u.id } : {}), ...f, username, claveNueva: f.claveNueva.trim() }), 'Usuario guardado')) cerrar();
  };
  return (
    <form className="formulario" onSubmit={enviar}>
      <Campo etiqueta="Nombre"><input value={f.name} onChange={pon('name')} required /></Campo>
      <Campo etiqueta="Usuario para entrar"><input value={f.username} onChange={pon('username')} required autoCapitalize="none" autoComplete="off" /></Campo>
      <Campo etiqueta={u.id ? 'Contraseña nueva' : 'Contraseña'} ayuda={u.id ? 'Dejala vacía para no cambiarla.' : 'Al menos 6 caracteres.'}><input type="password" value={f.claveNueva} onChange={pon('claveNueva')} required={!u.id} minLength={6} autoComplete="new-password" /></Campo>
      <Pestanas etiqueta="Permiso" valor={f.role} cambiar={role => setF({ ...f, role })} opciones={[{ id: 'empleado', titulo: 'Empleado' }, { id: 'admin', titulo: 'Administrador' }]} />
      <button className="btn primario">Guardar usuario</button>
      {u.id && u.id !== yo && !unicoAdmin && <Boton className="enlace rojo" alTocar={() => borrarUsuario(u.id)} exito="Usuario borrado" luego={cerrar}><Trash2 />Borrar usuario</Boton>}
    </form>
  );
}
