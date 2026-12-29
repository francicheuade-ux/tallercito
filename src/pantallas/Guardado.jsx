import { useState } from 'react';
import { CircleCheck, FileText, PackagePlus, ScanLine } from 'lucide-react';
import { useDato } from '../nucleo/almacen';
import { estadoDe, numeroOrden, totalDe } from '../nucleo/reglas';
import { Cabecera, Patente, Vacio } from '../ui/piezas';
import HojaPrecio from '../ui/HojaPrecio';
import { escanear } from '../ui/avisos';
import { ir } from '../ui/ruta';

// Ya está: lo demás es para el que quiera seguir.
export default function Guardado({ id }) {
  const r = useDato('repairs').find(x => x.id === id), [hoja, setHoja] = useState('');
  if (!r) return <Vacio titulo="Esta orden ya no existe" />;
  return (
    <>
      <Cabecera titulo="Guardado" atras={['taller']} />
      <section className="panel formulario guardado">
        <CircleCheck className="tilde" aria-hidden />
        <div><h2>{r.vehicle || 'Vehículo'}</h2><p className="suave">Orden {numeroOrden(r)}, {estadoDe(r).paso.toLowerCase()}</p></div>
        <Patente p={r.plate} />
        <button className="btn primario grande" onClick={() => escanear()}><ScanLine />Escanear otro auto</button>
        <p className="suave">Si querés, ahora o después</p>
        <button className="btn" onClick={() => escanear({ trabajoId: id })}><PackagePlus />Usé un repuesto</button>
        <button className="btn" onClick={() => setHoja('precio')}>{totalDe(r) ? 'Cambiar el precio' : 'Poner precio'}</button>
        {!r.budgetId && <button className="btn" onClick={() => setHoja('presupuesto')}><FileText />Hacer presupuesto</button>}
        <button className="btn" onClick={() => ir('orden', id)}>Ver la orden</button>
      </section>
      <HojaPrecio r={r} abierta={hoja === 'precio'} cerrar={() => setHoja('')} />
      <HojaPrecio r={r} nuevo abierta={hoja === 'presupuesto'} cerrar={() => setHoja('')} />
    </>
  );
}
