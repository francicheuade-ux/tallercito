// Cámara del escáner. Lo que más hace fallar un lector es el foco: elegir bien la lente,
// arrancar con acercamiento (para no pegar el teléfono al código) y reenfocar al tocar.
const GUARDADA = 'camara-elegida';

const traseras = async () => (await navigator.mediaDevices.enumerateDevices())
  .filter(d => d.kind === 'videoinput' && !/front|frontal|delantera|user|facetime/i.test(d.label));

// En iPhone, las cámaras "doble gran angular" y "triple" pasan solas a macro al acercarse.
// En Android, "camera 0" es la principal, la que tiene autofoco.
const puntaje = d => (/triple/i.test(d.label) ? 4 : /dual wide|doble gran|gran angular doble/i.test(d.label) ? 5 : /camera2? 0\b/i.test(d.label) ? 3 : /ultra|tele|macro/i.test(d.label) ? -1 : 0);

const abrir = async quien => {
  const base = { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 }, ...quien };
  try { return await navigator.mediaDevices.getUserMedia({ audio: false, video: base }); }
  catch (e) {
    if (e.name === 'NotAllowedError') throw e;
    return navigator.mediaDevices.getUserMedia({ audio: false, video: quien });
  }
};
const cortar = s => s.getTracks().forEach(t => t.stop());

export async function prenderCamara(video, pedida) {
  const recordada = pedida || localStorage.getItem(GUARDADA);
  let stream = await abrir(recordada ? { deviceId: { exact: recordada } } : { facingMode: { ideal: 'environment' } })
    .catch(e => { if (!recordada || e.name === 'NotAllowedError') throw e; localStorage.removeItem(GUARDADA); return abrir({ facingMode: { ideal: 'environment' } }); });
  const lista = await traseras().catch(() => []);
  let actual = stream.getVideoTracks()[0].getSettings().deviceId;
  // Los nombres de las cámaras recién se ven con el permiso dado: ahí se elige la mejor.
  if (!recordada) {
    const mejor = [...lista].sort((a, b) => puntaje(b) - puntaje(a))[0];
    if (mejor && puntaje(mejor) > 0 && mejor.deviceId !== actual) {
      cortar(stream);
      stream = await abrir({ deviceId: { exact: mejor.deviceId } }).catch(() => abrir({ facingMode: { ideal: 'environment' } }));
      actual = stream.getVideoTracks()[0].getSettings().deviceId;
    }
  }
  const pista = stream.getVideoTracks()[0];
  const cap = pista.getCapabilities?.() || {};
  const poner = x => pista.applyConstraints({ advanced: [x] });
  if (cap.focusMode?.includes('continuous')) await poner({ focusMode: 'continuous' }).catch(() => {});
  if (cap.exposureMode?.includes('continuous')) await poner({ exposureMode: 'continuous' }).catch(() => {});
  const zoom = cap.zoom?.max >= 1.5 ? { min: cap.zoom.min, max: cap.zoom.max } : null;
  video.srcObject = stream;
  await video.play().catch(() => {});
  return {
    linterna: !!cap.torch,
    zoom,
    otras: lista.length > 1,
    pista,
    // La foto fija sale con más detalle que el video, si el teléfono lo permite.
    async foto() {
      try { return await new window.ImageCapture(pista).takePhoto(); } catch { return video; }
    },
    ponerLinterna: on => poner({ torch: on }),
    ponerZoom: z => poner({ zoom: Math.min(zoom.max, Math.max(zoom.min, z)) }),
    async enfocar() {
      if (cap.focusMode?.includes('single-shot')) await poner({ focusMode: 'single-shot' }).catch(() => {});
      if (cap.focusMode?.includes('continuous')) setTimeout(() => poner({ focusMode: 'continuous' }).catch(() => {}), 900);
    },
    siguiente() {
      const i = lista.findIndex(d => d.deviceId === actual);
      const d = lista[(i + 1) % lista.length];
      localStorage.setItem(GUARDADA, d.deviceId);
      return d.deviceId;
    },
    apagar: () => cortar(stream),
  };
}

const lienzo = document.createElement('canvas');
// Saca del video lo que se ve en pantalla (se muestra recortado, object-fit: cover).
// cuadrado: alto de la zona en proporción al ancho; sin eso, toda la pantalla.
// Devuelve también cómo pasar de la imagen a la pantalla, para marcar lo que se reconoce.
export function capturar(video, { cuadrado, ancho = 1100, lado = 1600 }) {
  const vw = video.videoWidth, vh = video.videoHeight;
  const { width: pw, height: ph } = video.getBoundingClientRect();
  if (!vw || !pw || video.readyState < 2) return null;
  const e = Math.max(pw / vw, ph / vh);
  const alto = cuadrado ? Math.min(ph, pw * cuadrado) : ph;
  const arriba = Math.max(0, Math.min(ph - alto, ph * 0.44 - alto / 2));
  const x = (vw * e - pw) / 2 / e, y = ((vh * e - ph) / 2 + arriba) / e, w = pw / e, h = alto / e;
  const img = pixeles(video, x, y, w, h, Math.min(ancho, w * Math.min(1, lado / h)));
  return { img, aPantalla: p => [p.x * pw / img.width, arriba + p.y * pw / img.width] };
}

function pixeles(fuente, x, y, w, h, ancho) {
  const k = Math.min(1, ancho / w);
  lienzo.width = Math.round(w * k); lienzo.height = Math.round(h * k);
  const c = lienzo.getContext('2d', { willReadFrequently: true });
  c.imageSmoothingQuality = 'high';
  c.drawImage(fuente, x, y, w, h, 0, 0, lienzo.width, lienzo.height);
  return c.getImageData(0, 0, lienzo.width, lienzo.height);
}

// Una foto entera, en varios tamaños: del más útil al más pesado.
export async function deFoto(archivo, tamanos) {
  const b = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
  return tamanos.map(t => () => pixeles(b, 0, 0, b.width, b.height, Math.min(b.width, b.width >= b.height ? t : t * b.width / b.height)));
}
