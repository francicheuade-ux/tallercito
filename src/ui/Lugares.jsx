import { useState } from 'react';
import { ChevronRight, PackageOpen, Warehouse } from 'lucide-react';
import { asegurarLugares } from '../nucleo/acciones';
import { cuantosTxt, estantesDe, TOPE_ESTANTES } from '../nucleo/lugares';
import { bajo, buscar } from '../nucleo/reglas';
import { Campo, Hoja, Vacio } from './piezas';
import { hacer } from './avisos';
import { ir } from './ruta';

export function ListaLugares({ q, lugares, sinLugar, verSinLugar, crear }) {
  const lista = lugares.filter(l => buscar(q, l.nombre, ...l.items.map(p => p.name)));
  if (!lugares.length) return <Vacio icono={Warehouse} titulo="Todavía no hay muebles ni estantes"><p>Cargalos, pegales la etiqueta y con escanearla ves todo lo que hay.</p><button className="btn primario" onClick={crear}>Cargar el primero</button></Vacio>;
  return (
    <>
      {sinLugar > 0 && !q && <div className="lista" style={{ marginBottom: 14 }}><button className="fila" onClick={verSinLugar}><span className="ico rojo"><PackageOpen /></span><span className="medio"><span className="t">Sin lugar anotado</span><span className="d">{cuantosTxt(sinLugar)}</span></span><ChevronRight aria-hidden /></button></div>}
      {!lista.length ? <Vacio titulo="Ningún lugar coincide" /> : <div className="lista">{lista.map(l => {
        const faltan = l.items.filter(bajo).length;
        return <button className="fila" key={l.nombre} onClick={() => ir('lugar', l.nombre)}><span className="ico azul"><Warehouse /></span><span className="medio"><span className="t">{l.nombre}</span><span className="d">{[cuantosTxt(l.items.length), faltan > 0 && `${faltan} para reponer`].filter(Boolean).join(', ')}</span></span><ChevronRight aria-hidden /></button>;
      })}</div>}
    </>
  );
}

export function NuevoLugar(p) {
  return <Hoja abierta={p.abierta} cerrar={p.cerrar} titulo="Nuevo mueble o estante"><Form imprimir={p.imprimir} /></Hoja>;
}

function Form({ imprimir }) {
  const [nombre, setNombre] = useState(''), [cuantos, setCuantos] = useState('');
  const n = parseInt(cuantos, 10) || 0, nombres = nombre.trim() ? estantesDe(nombre, n) : [];
  const enviar = async e => {
    e.preventDefault();
    if (await hacer(() => asegurarLugares(nombres), nombres.length === 1 ? 'Lugar creado' : `${nombres.length} estantes creados`)) imprimir(nombres);
  };
  return (
    <form className="formulario" onSubmit={enviar}>
      <Campo etiqueta="¿Cómo le dicen?"><input value={nombre} onChange={e => setNombre(e.target.value)} placeholder="Mueble amarillo" required pattern=".*\S.*" maxLength={50} autoComplete="off" autoFocus /></Campo>
      <Campo etiqueta="¿Cuántos estantes o cajones tiene?" ayuda={n > TOPE_ESTANTES ? `Se cargan hasta ${TOPE_ESTANTES} por vez.` : nombres.length > 1 ? `Se crean desde «${nombres[0]}» hasta «${nombres.at(-1)}».` : 'Si es uno solo, dejalo vacío.'}><input inputMode="numeric" value={cuantos} onChange={e => setCuantos(e.target.value.replace(/\D/g, ''))} autoComplete="off" /></Campo>
      <button className="btn primario">{nombres.length > 1 ? `Crear ${nombres.length} y ver las etiquetas` : 'Crear y ver la etiqueta'}</button>
    </form>
  );
}
