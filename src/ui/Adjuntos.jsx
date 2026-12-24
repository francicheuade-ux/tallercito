import { useEffect, useState } from 'react';
import { Camera, FileText, Trash2, Paperclip } from 'lucide-react';
import { leerFotos } from '../nucleo/almacen';
import { guardarFoto, borrar } from '../nucleo/acciones';
import { achicarFoto, leerPdf } from '../nucleo/fotos';
import { Hoja, Boton } from './piezas';
import { avisar, hacer } from './avisos';

const esPdf = f => f.data.startsWith('data:application/pdf');
async function abrirPdf(f) {
  const w = window.open('', '_blank');
  if (!w) { avisar('El navegador bloqueó la ventana. Permití las ventanas emergentes.', 'error'); return; }
  w.location = URL.createObjectURL(await (await fetch(f.data)).blob());
}

// Fotos (y PDF, si se permite) guardados junto a una orden o un presupuesto.
export default function Adjuntos({ id, titulo, pdf, alCambiar }) {
  const [fotos, setFotos] = useState([]);
  const [ver, setVer] = useState(null);
  const [subiendo, setSubiendo] = useState(false);
  const cargar = () => leerFotos(id).then(l => { setFotos(l); alCambiar?.(l.length); }).catch(console.error);
  useEffect(() => { leerFotos(id).then(setFotos).catch(console.error); }, [id]);
  const subir = async archivos => {
    const pesado = archivos.find(a => a.type === 'application/pdf' && a.size > 700_000);
    if (pesado) { avisar('Ese PDF pesa más de 700 KB. Subí una foto de la hoja.', 'error'); return; }
    setSubiendo(true);
    await hacer(async () => { for (const a of archivos) await guardarFoto(id, await (a.type === 'application/pdf' ? leerPdf(a) : achicarFoto(a))); }, archivos.length === 1 ? 'Archivo guardado' : 'Archivos guardados');
    await cargar(); setSubiendo(false);
  };
  const acepta = a => a.type.startsWith('image/') || (pdf && a.type === 'application/pdf');
  return (
    <section className="panel" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); const l = [...e.dataTransfer.files].filter(acepta); if (l.length) subir(l); }}>
      <h2>{titulo}</h2>
      <div className="fotos">
        {fotos.map(f => (esPdf(f)
          ? <button key={f.id} onClick={() => setVer(f)} aria-label="PDF adjunto"><span style={{ display: 'grid', justifyItems: 'center' }}><FileText />PDF</span></button>
          : <button key={f.id} onClick={() => setVer(f)}><img src={f.data} alt="Foto adjunta" loading="lazy" /></button>))}
        <label>{subiendo ? <span className="chica">Subiendo…</span> : pdf ? <Paperclip aria-hidden /> : <Camera aria-hidden />}<input className="oculto" type="file" accept={pdf ? 'image/*,application/pdf' : 'image/*'} multiple disabled={subiendo} onChange={e => { const l = [...e.target.files]; e.target.value = ''; if (l.length) subir(l); }} aria-label={`Agregar: ${titulo}`} /></label>
      </div>
      <Hoja abierta={!!ver} cerrar={() => setVer(null)} titulo="Adjunto" ancha>
        {ver && <>{esPdf(ver) ? <button className="btn" onClick={() => abrirPdf(ver)}><FileText />Abrir PDF</button> : <img className="foto-grande" src={ver.data} alt="Foto adjunta" />}<Boton className="enlace rojo" alTocar={() => borrar('photos', ver.id)} exito="Archivo borrado" luego={() => { setVer(null); cargar(); }}><Trash2 />Borrar archivo</Boton></>}
      </Hoja>
    </section>
  );
}
