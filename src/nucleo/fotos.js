// Achica la foto antes de guardarla: carga rápido y entra en la base (tope de 1 MB por registro).
export async function achicarFoto(archivo, lado = 1400) {
  const bmp = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
  let calidad = 0.72, data;
  do {
    const k = Math.min(1, lado / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    const g = c.getContext('2d');
    // Los diagramas suelen venir con fondo transparente: sin esto quedan negros.
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(bmp, 0, 0, c.width, c.height);
    data = c.toDataURL('image/jpeg', calidad);
    lado *= 0.8; calidad -= 0.04;
  } while (data.length > 700_000);
  return data;
}

export const leerPdf = archivo => new Promise((ok, mal) => {
  const r = new FileReader();
  r.onload = () => ok(r.result); r.onerror = () => mal(r.error);
  r.readAsDataURL(archivo);
});
