// Lectura de patentes con dos redes chicas: una encuentra la patente en la imagen y la otra,
// entrenada con patentes argentinas, lee las letras. Funciones puras: las usa el worker.
const LETRAS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_';
const LADO = 384, AN = 140, AL = 70, LUGARES = 7;
// Solo se aceptan formas argentinas: AA123BB, ABC123 y moto A123BCD.
const MOLDES = ['LLNNNLL', 'LLLNNN_', 'LNNNLLL'];
const sirve = { L: [...LETRAS].map((c, i) => (/[A-Z]/.test(c) ? i : -1)).filter(i => i >= 0), N: [...LETRAS].map((c, i) => (/\d/.test(c) ? i : -1)).filter(i => i >= 0), _: [36] };

// Reduce o agranda un recorte. Promedia al reducir mucho, para no perder trazos finos.
function muestra({ data, width, height }, x0, y0, w, h, an, al, poner) {
  const px = w / an, py = h / al;
  const nx = Math.max(1, Math.min(4, Math.round(px))), ny = Math.max(1, Math.min(4, Math.round(py)));
  for (let y = 0; y < al; y++) {
    for (let x = 0; x < an; x++) {
      let r = 0, g = 0, b = 0;
      for (let j = 0; j < ny; j++) {
        for (let i = 0; i < nx; i++) {
          const fx = Math.min(width - 1, Math.max(0, x0 + (x + (i + 0.5) / nx) * px - 0.5)), fy = Math.min(height - 1, Math.max(0, y0 + (y + (j + 0.5) / ny) * py - 0.5));
          const ax = Math.floor(fx), ay = Math.floor(fy), bx = Math.min(width - 1, ax + 1), by = Math.min(height - 1, ay + 1);
          const dx = fx - ax, dy = fy - ay;
          const p = (ay * width + ax) * 4, q = (ay * width + bx) * 4, s = (by * width + ax) * 4, t = (by * width + bx) * 4;
          const a1 = (1 - dx) * (1 - dy), a2 = dx * (1 - dy), a3 = (1 - dx) * dy, a4 = dx * dy;
          r += data[p] * a1 + data[q] * a2 + data[s] * a3 + data[t] * a4;
          g += data[p + 1] * a1 + data[q + 1] * a2 + data[s + 1] * a3 + data[t + 1] * a4;
          b += data[p + 2] * a1 + data[q + 2] * a2 + data[s + 2] * a3 + data[t + 2] * a4;
        }
      }
      const n = nx * ny;
      poner(y * an + x, r / n, g / n, b / n);
    }
  }
}

export async function buscarPlacas(ort, red, img) {
  const k = Math.min(LADO / img.width, LADO / img.height);
  const an = Math.round(img.width * k), al = Math.round(img.height * k), ox = (LADO - an) >> 1, oy = (LADO - al) >> 1;
  const t = new Float32Array(3 * LADO * LADO).fill(114 / 255), plano = LADO * LADO;
  muestra(img, 0, 0, img.width, img.height, an, al, (i, r, g, b) => {
    const j = (Math.floor(i / an) + oy) * LADO + (i % an) + ox;
    t[j] = r / 255; t[plano + j] = g / 255; t[2 * plano + j] = b / 255;
  });
  const sal = await red.run({ [red.inputNames[0]]: new ort.Tensor('float32', t, [1, 3, LADO, LADO]) });
  const { data, dims } = sal[red.outputNames[0]];
  const cajas = [];
  for (let i = 0; i < dims[0]; i++) {
    const [, x1, y1, x2, y2, , seguro] = data.subarray(i * 7, i * 7 + 7);
    if (seguro >= 0.3) cajas.push({ x: (x1 - ox) / k, y: (y1 - oy) / k, w: (x2 - x1) / k, h: (y2 - y1) / k, seguro });
  }
  return cajas.sort((a, b) => b.seguro - a.seguro).slice(0, 2);
}

// Lee la misma patente con recortes apenas distintos y promedia: una letra dudosa cambia de un
// recorte a otro, y así se nota la duda en vez de darla por buena.
const RECORTES = [[0, 0, 0], [0.04, 0, 0.02], [-0.02, 0.015, 0], [0.02, -0.015, -0.02]];
export async function leerPlaca(ort, red, img, c, recortes = RECORTES) {
  const p = new Float32Array(LUGARES * LETRAS.length);
  for (const [aire, dx, dy] of recortes) {
    const g = new Uint8Array(AN * AL), mx = c.w * aire, my = c.h * aire;
    muestra(img, c.x - mx + dx * c.w, c.y - my + dy * c.h, c.w + mx * 2, c.h + my * 2, AN, AL, (i, r, v, b) => { g[i] = Math.round(r * 0.299 + v * 0.587 + b * 0.114); });
    const sal = await red.run({ [red.inputNames[0]]: new ort.Tensor('uint8', g, [1, AL, AN, 1]) });
    const q = sal[red.outputNames[0]].data;
    for (let i = 0; i < p.length; i++) p[i] += q[i] / recortes.length;
  }
  return MOLDES.map(molde => {
    let texto = '', suma = 0, peor = 1;
    for (let l = 0; l < LUGARES; l++) {
      let mejor = -1, cual = 0;
      for (const i of sirve[molde[l]]) { const v = p[l * LETRAS.length + i]; if (v > mejor) { mejor = v; cual = i; } }
      if (LETRAS[cual] !== '_') texto += LETRAS[cual];
      suma += Math.log(Math.max(mejor, 1e-9)); peor = Math.min(peor, mejor);
    }
    return { patente: texto, seguro: Math.exp(suma / LUGARES), peor };
  }).sort((a, b) => b.seguro - a.seguro)[0];
}
