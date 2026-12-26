import { useEffect, useState } from 'react';
import { Check, Download, FolderOpen, Share2, TriangleAlert } from 'lucide-react';
import { leerFotos, useDato } from '../nucleo/almacen';
import { enInicio, entregar } from '../nucleo/archivo';
import { hayInforme, partesInforme } from '../nucleo/informe';
import { formatearPatente } from '../nucleo/reglas';
import { Boton, Hoja } from './piezas';
import { avisar } from './avisos';

export default function HojaCarpeta({ b, r, abierta, cerrar }) {
  return <Hoja abierta={abierta} cerrar={cerrar} titulo="Carpeta en PDF"><Cuerpo b={b} r={r} /></Hoja>;
}

function Cuerpo({ b, r }) {
  const taller = useDato('config').tallerConfig || {};
  const [adj, setAdj] = useState(null);
  const [conFotos, setConFotos] = useState(true);
  const [conInforme, setConInforme] = useState(true);
  const [lista, setLista] = useState(null);
  const x = b || r, oc = b?.oc || r?.oc, idB = b?.id, idR = r?.id;
  useEffect(() => {
    let vivo = true;
    Promise.all([idB ? leerFotos(idB) : [], idR ? leerFotos(`factura-${idR}`) : [], idR ? leerFotos(idR) : []])
      .then(([oc, factura, fotos]) => vivo && setAdj({ oc, factura, fotos: fotos.filter(f => f.data.startsWith('data:image')) }))
      .catch(e => { console.error(e); if (vivo) setAdj({ error: true }); });
    return () => { vivo = false; };
  }, [idB, idR]);
  const nombre = `Carpeta ${[x.vehicle, formatearPatente(x.plate), oc?.numero && `OC ${oc.numero}`].filter(Boolean).join(' ')}.pdf`.replace(/[\\/:*?"<>|]/g, '-');

  if (!adj) return <p className="suave">Buscando los papeles…</p>;
  if (adj.error) return <p className="suave">No se pudieron leer los adjuntos. Revisá la señal y volvé a abrir la carpeta.</p>;

  const armar = async () => {
    const { armarCarpeta } = await import('../nucleo/carpeta');
    const empresa = (taller.empresas || []).find(e => e.id === b?.empresaId) || taller.empresas?.[0] || { nombre: taller.nombre };
    const c = await armarCarpeta({ x, b, r, empresa, adjuntosOC: adj.oc, adjuntosFactura: adj.factura, fotos: conFotos ? adj.fotos : [], informe: conInforme && r && hayInforme(r) ? partesInforme(r) : [] });
    const file = new File([c.archivo], nombre, { type: 'application/pdf' });
    setLista({ file, hojas: c.hojas, fallidos: c.fallidos });
    return true;
  };
  const bajar = () => entregar(lista.file).catch(() => avisar('No se pudo pasar el archivo. Probá de nuevo.', 'error'));
  const compartir = () => navigator.share({ files: [lista.file] }).catch(e => { if (e.name !== 'AbortError') avisar('No se pudo compartir. Probá con descargar.', 'error'); });
  const renglon = (ok, t, falta) => <li className={ok ? '' : 'falta'}>{ok ? <Check /> : <TriangleAlert />}<span>{t}{!ok && <small>{falta}</small>}</span></li>;
  const cuantos = n => (n === 1 ? '1 archivo' : `${n} archivos`);

  return (
    <div className="formulario">
      <ul className="papeles">
        {renglon(!!b, 'Presupuesto', 'Esta orden no salió de un presupuesto')}
        {renglon(adj.oc.length > 0, `Orden de compra${adj.oc.length ? `, ${cuantos(adj.oc.length)}` : ''}`, b ? 'Falta el papel: subilo en el presupuesto' : 'Se guarda junto al presupuesto')}
        {renglon(adj.factura.length > 0, `Factura${adj.factura.length ? `, ${cuantos(adj.factura.length)}` : ''}`, r ? 'Falta el papel: subilo en la orden de trabajo' : 'Todavía no hay orden de trabajo')}
        {r && hayInforme(r) && <li><label className="interruptor"><input type="checkbox" checked={conInforme} onChange={e => { setConInforme(e.target.checked); setLista(null); }} />Incluir el informe de diagnóstico</label></li>}
        {adj.fotos.length > 0 && <li><label className="interruptor"><input type="checkbox" checked={conFotos} onChange={e => { setConFotos(e.target.checked); setLista(null); }} />Incluir {adj.fotos.length === 1 ? 'la foto' : `las ${adj.fotos.length} fotos`} del trabajo</label></li>}
      </ul>
      {!lista ? <Boton className="btn primario" alTocar={armar}><FolderOpen />Armar carpeta</Boton> : (
        <>
          <p>Lista: {lista.hojas} hojas.{lista.fallidos.length > 0 && ` No se pudo incluir ${[...new Set(lista.fallidos)].join(' ni ')}: el archivo está protegido o dañado.`}</p>
          <div className="botones">
            <button className="btn primario" onClick={bajar}>{enInicio() ? <><Share2 />Imprimir, mandar o guardar</> : <><Download />Descargar</>}</button>
            {!enInicio() && navigator.canShare?.({ files: [lista.file] }) && <button className="btn" onClick={compartir}><Share2 />Compartir</button>}
          </div>
        </>
      )}
    </div>
  );
}
