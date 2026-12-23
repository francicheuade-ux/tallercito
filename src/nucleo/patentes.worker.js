import * as ort from 'onnxruntime-web/wasm';
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import { atender } from './trabajador';
import { buscarPlacas, leerPlaca } from './patentes-motor';

ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = { wasm: wasmUrl };
let redes;
const preparar = () => (redes ||= Promise.all(['donde', 'letras'].map(n => ort.InferenceSession.create(`/modelos/patente-${n}-1.onnx`)))
  .catch(e => { redes = null; throw e; }));

atender(async ({ img }) => {
  const [donde, letras] = await preparar();
  if (!img) return [];
  const leidas = [];
  for (const c of await buscarPlacas(ort, donde, img)) leidas.push({ ...await leerPlaca(ort, letras, img, c), puntos: [{ x: c.x, y: c.y }, { x: c.x + c.w, y: c.y }, { x: c.x + c.w, y: c.y + c.h }, { x: c.x, y: c.y + c.h }] });
  return leidas.sort((a, b) => b.seguro - a.seguro);
});
