// En el iPhone, con la app en la pantalla de inicio, no se puede imprimir ni abrir otra ventana (queda una hoja
// sin forma de volver). Ahí todo papel sale como archivo por el menú de compartir: imprimir, WhatsApp, guardar.
export const enInicio = () => navigator.standalone === true;

const bajar = archivo => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(archivo); a.download = archivo.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
};
const compartir = archivo => navigator.share({ files: [archivo] });

// Si preparar el archivo tardó, el iPhone pide otro toque para compartir.
function pedirToque(archivo) {
  return new Promise(listo => {
    const d = document.createElement('dialog');
    d.className = 'hoja';
    d.innerHTML = '<div class="hoja-cuerpo"><div class="hoja-titulo"><h2>Ya está listo</h2></div><button type="button" class="btn primario">Imprimir, mandar o guardar</button><button type="button" class="btn">Cancelar</button></div>';
    const [si, no] = d.querySelectorAll('button');
    si.onclick = () => compartir(archivo).catch(e => { if (e.name !== 'AbortError') console.error(e); }).finally(() => d.close());
    no.onclick = () => d.close();
    d.onclose = () => { d.remove(); listo(); };
    document.body.append(d); d.showModal();
  });
}

export async function entregar(archivo) {
  if (!enInicio() || !navigator.canShare?.({ files: [archivo] })) { bajar(archivo); return; }
  try { await compartir(archivo); } catch (e) {
    if (e.name === 'AbortError') return;
    if (e.name !== 'NotAllowedError') throw e;
    await pedirToque(archivo);
  }
}
export const nombreArchivo = t => t.replace(/[\\/:*?"<>|]/g, '-').trim();
