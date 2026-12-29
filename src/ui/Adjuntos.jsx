import { useEffect, useRef, useState } from 'react';
import { Camera, ClipboardPaste, FileText, Trash2, Paperclip } from 'lucide-react';
import { leerFotos } from '../nucleo/almacen';
import { guardarFoto, borrar } from '../nucleo/acciones';
import { enInicio, entregar } from '../nucleo/archivo';
import { achicarFoto, leerPdf } from '../nucleo/fotos';
import { Hoja, Boton } from './piezas';
import { avisar, hacer } from './avisos';

const esPdf = f => f.data.startsWith('data:application/pdf');
async function abrirPdf(f) {
  if (enInicio()) { await entregar(new File([await (await fetch(f.data)).blob()], 'Adjunto.pdf', { type: 'application/pdf' })); return; }
  const w = window.open('', '_blank');
  if (!w) { avisar('El navegador bloqueó la ventana. Permití las ventanas emergentes.', 'error'); return; }
  w.location = URL.createObjectURL(await (await fetch(f.data)).blob());
}

// Fotos (y PDF, si se permite) guardados junto a una orden o un presupuesto.
export default function Adjuntos({ id, titulo, pdf, pegar, alCambiar, alContar, soloVer }) {
  const [fotos, setFotos] = useState([]);
  const [ver, setVer] = useState(null);
  const [subiendo, setSubiendo] = useState(false);
  useEffect(() => { alContar?.(fotos.length); }, [fotos.length, alContar]);
  const cargar = () => leerFotos(id).then(l => { setFotos(l); alCambiar?.(l.length); }).catch(console.error);
  useEffect(() => { leerFotos(id).then(setFotos).catch(console.error); }, [id]);
  const subir = async archivos => {
    const pesado = archivos.find(a => a.type === 'application/pdf' && a.size > 700_000);
    if (pesado) { avisar('Ese PDF pesa más de 700 KB. Subí una foto de la hoja.', 'error'); return; }
    setSubiendo(true);
    await hacer(async () => { for (const a of archivos) await guardarFoto(id, await (a.type === 'application/pdf' ? leerPdf(a) : achicarFoto(a, pegar ? 2600 : undefined))); }, archivos.length === 1 ? 'Archivo guardado' : 'Archivos guardados');
    await cargar(); setSubiendo(false);
  };
  const ultimo = useRef(subir);
  useEffect(() => { ultimo.current = subir; });
  useEffect(() => {
    if (!pegar) return undefined;
    const oir = e => { const l = [...(e.clipboardData?.files || [])].filter(a => a.type.startsWith('image/')); if (l.length) { e.preventDefault(); ultimo.current(l); } };
    document.addEventListener('paste', oir);
    return () => document.removeEventListener('paste', oir);
  }, [pegar]);
  const pegarImagen = async () => {
    try {
      for (const x of await navigator.clipboard.read()) {
        const t = x.types.find(y => y.startsWith('image/'));
        if (t) { await subir([new File([await x.getType(t)], 'pegada', { type: t })]); return; }
      }
      avisar('No hay ninguna imagen copiada. En la página, mantené apretada la imagen y elegí Copiar.', 'error');
    } catch (e) { console.error(e); avisar('El navegador no dejó pegar. Guardá la imagen y subila con el clip.', 'error'); }
  };
  const acepta = a => a.type.startsWith('image/') || (pdf && a.type === 'application/pdf');
  if (soloVer && !fotos.length) return null;
  return (
    <section className={soloVer ? '' : 'panel'} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); if (soloVer) return; const l = [...e.dataTransfer.files].filter(acepta); if (l.length) subir(l); }}>
      {soloVer ? <h4>{titulo}</h4> : <h2>{titulo}</h2>}
      <div className="fotos">
        {fotos.map(f => (esPdf(f)
          ? <button type="button" key={f.id} onClick={() => setVer(f)} aria-label="PDF adjunto"><span style={{ display: 'grid', justifyItems: 'center' }}><FileText />PDF</span></button>
          : <button type="button" key={f.id} onClick={() => setVer(f)}><img src={f.data} alt="Foto adjunta" loading="lazy" /></button>))}
        {!soloVer && <label>{subiendo ? <span className="chica">Subiendo…</span> : pdf ? <Paperclip aria-hidden /> : <Camera aria-hidden />}<input id={`archivo-${id}`} className="oculto" type="file" accept={pdf ? 'image/*,application/pdf' : 'image/*'} multiple disabled={subiendo} onChange={e => { const l = [...e.target.files]; e.target.value = ''; if (l.length) subir(l); }} aria-label={`Agregar: ${titulo}`} /></label>}
      </div>
      {pegar && navigator.clipboard?.read && <button type="button" className="btn" style={{ marginTop: 12 }} disabled={subiendo} onClick={pegarImagen}><ClipboardPaste />Pegar imagen copiada</button>}
      <Hoja abierta={!!ver} cerrar={() => setVer(null)} titulo="Adjunto" ancha>
        {ver && <>{esPdf(ver) ? <button className="btn" onClick={() => abrirPdf(ver)}><FileText />Abrir PDF</button> : <img className="foto-grande" src={ver.data} alt="Foto adjunta" />}{!soloVer && <Boton className="enlace rojo" alTocar={() => borrar('photos', ver.id)} exito="Archivo borrado" luego={() => { setVer(null); cargar(); }}><Trash2 />Borrar archivo</Boton>}</>}
      </Hoja>
    </section>
  );
}
