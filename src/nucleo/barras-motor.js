// Segundo intento para códigos difíciles: borrosos, movidos, torcidos o con sombra.
// En vez de buscar bordes nítidos (que no hay), encuentra hacia dónde van las barras, promedia
// a lo largo de ellas y busca qué número, una vez desenfocado, se parece más a lo que se ve.
const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const dadoVuelta = s => [...s].reverse().join('');
const negado = s => [...s].map(c => (c === '1' ? '0' : '1')).join('');
const R = L.map(negado), G = R.map(dadoVuelta);
const PARIDAD = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
const POR = 4; // muestras por módulo

export function gris({ data, width, height }) {
  const g = new Float32Array(width * height);
  for (let i = 0, p = 0; i < g.length; i++, p += 4) g[i] = data[p] * 0.299 + data[p + 1] * 0.587 + data[p + 2] * 0.114;
  return { g, w: width, h: height };
}

// Dónde están las barras y con qué inclinación.
export function ubicar({ g, w, h }) {
  const B = 24, bloques = [];
  for (let by = 1; by + B < h - 1; by += B) {
    for (let bx = 1; bx + B < w - 1; bx += B) {
      let xx = 0, yy = 0, xy = 0;
      for (let y = by; y < by + B; y += 2) {
        for (let x = bx; x < bx + B; x += 2) {
          const i = y * w + x, dx = g[i + 1] - g[i - 1], dy = g[i + w] - g[i - w];
          xx += dx * dx; yy += dy * dy; xy += dx * dy;
        }
      }
      const e = xx + yy, coh = Math.hypot(xx - yy, 2 * xy) / (e + 1e-6);
      if (e > 144 * 4 && coh > 0.75) bloques.push({ x: bx + B / 2, y: by + B / 2, e: Math.sqrt(e), a: Math.atan2(2 * xy, xx - yy) / 2 });
    }
  }
  if (bloques.length < 4) return [];
  const salida = [];
  let quedan = bloques;
  for (let n = 0; n < 2 && quedan.length >= 4; n++) {
    // El grupo más denso de bloques con la misma dirección.
    const cerca = (p, q) => Math.abs(p.x - q.x) < 110 && Math.abs(p.y - q.y) < 110 && Math.abs(Math.sin(p.a - q.a)) < 0.2;
    let mejor = null, suma = 0;
    for (const p of quedan) { let s = 0; for (const q of quedan) if (cerca(p, q)) s += q.e; if (s > suma) { suma = s; mejor = p; } }
    const grupo = new Set([mejor]);
    for (const p of grupo) for (const q of quedan) if (!grupo.has(q) && Math.hypot(p.x - q.x, p.y - q.y) < 60 && Math.abs(Math.sin(mejor.a - q.a)) < 0.2) grupo.add(q);
    let t = 0, cx = 0, cy = 0, s2 = 0, c2 = 0;
    for (const q of grupo) { t += q.e; cx += q.x * q.e; cy += q.y * q.e; s2 += Math.sin(2 * q.a) * q.e; c2 += Math.cos(2 * q.a) * q.e; }
    cx /= t; cy /= t;
    const ang = Math.atan2(s2, c2) / 2;
    // Eje largo del grupo: si el código está visto de costado no es perpendicular a las barras.
    let xx = 0, yy = 0, xy = 0;
    for (const q of grupo) { const dx = q.x - cx, dy = q.y - cy; xx += dx * dx; yy += dy * dy; xy += dx * dy; }
    if (grupo.size >= 4) salida.push({ cx, cy, ang, eje: Math.atan2(2 * xy, xx - yy) / 2, n: grupo.size });
    quedan = quedan.filter(q => !grupo.has(q));
  }
  return salida;
}

// Lee una línea que cruza las barras, promediando un poco a lo largo de ellas.
export function perfil({ g, w, h }, cx, cy, ang, barras, grosor) {
  const ux = Math.cos(ang), uy = Math.sin(ang), vx = -Math.sin(barras), vy = Math.cos(barras);
  const largo = Math.ceil(Math.hypot(w, h) / 2), v = [], centro = [];
  for (let t = -largo; t <= largo; t++) {
    let s = 0, n = 0;
    for (let k = -grosor; k <= grosor; k += 2) {
      const x = cx + ux * t + vx * k, y = cy + uy * t + vy * k;
      const ix = Math.floor(x), iy = Math.floor(y);
      if (ix < 0 || iy < 0 || ix >= w - 1 || iy >= h - 1) continue;
      const fx = x - ix, fy = y - iy, i = iy * w + ix;
      s += (g[i] * (1 - fx) + g[i + 1] * fx) * (1 - fy) + (g[i + w] * (1 - fx) + g[i + w + 1] * fx) * fy; n++;
    }
    if (n > grosor / 2) { v.push(s / n); centro.push(t); }
  }
  return { v: Float32Array.from(v), medio: centro.indexOf(0) };
}

// Tramo con barras alrededor del centro.
export function tramo({ v, medio }, exigencia = 0.3) {
  const n = v.length;
  if (n < 60 || medio < 0) return null;
  const e = new Float32Array(n);
  for (let i = 1; i < n - 1; i++) e[i] = Math.abs(v[i + 1] - v[i - 1]);
  const r = 9, s = new Float32Array(n);
  for (let i = 0; i < n; i++) { let m = 0; for (let k = Math.max(0, i - r); k <= Math.min(n - 1, i + r); k++) m = Math.max(m, e[k]); s[i] = m; }
  const cerca = [...s.subarray(Math.max(0, medio - 60), medio + 60)].sort((a, b) => a - b);
  const corte = cerca[cerca.length >> 1] * exigencia;
  if (corte < 0.4) return null;
  let a = medio, b = medio;
  while (a > 0 && s[a - 1] > corte) a--;
  while (b < n - 1 && s[b + 1] > corte) b++;
  a += r; b -= r;
  return b - a > 60 ? [a, b] : null;
}

const moldes = new Map();
// Cada dígito desenfocado, con sus vecinos (que siempre se conocen: barra o espacio).
function moldesDe(sigma) {
  if (moldes.has(sigma)) return moldes.get(sigma);
  const nucleo = [], rad = Math.ceil(sigma * 3 * POR);
  let t = 0;
  for (let i = -rad; i <= rad; i++) { const x = Math.exp(-0.5 * (i / POR / sigma) ** 2); nucleo.push(x); t += x; }
  const hacer = (patron, antes, despues) => {
    const bits = antes + patron + despues, m = new Float32Array(patron.length * POR);
    for (let i = 0; i < m.length; i++) {
      let s = 0;
      for (let k = -rad; k <= rad; k++) { const j = Math.floor((i + k) / POR + antes.length + 1e-6); s += (bits[Math.max(0, Math.min(bits.length - 1, j))] === '1' ? 1 : 0) * nucleo[k + rad]; }
      m[i] = s / t;
    }
    let med = 0; for (const x of m) med += x; med /= m.length;
    let e = 0; for (let i = 0; i < m.length; i++) { m[i] -= med; e += m[i] * m[i]; }
    return { m, e };
  };
  const x = {
    L: L.map(p => hacer(p, '01', '01')), G: G.map(p => hacer(p, '01', '01')), R: R.map(p => hacer(p, '10', '10')),
    ini: hacer('00101', '00', '01'), med: hacer('01010', '01', '10'), fin: hacer('10100', '10', '00'),
  };
  moldes.set(sigma, x);
  return x;
}

// Muestras de un trozo de `mod` módulos, sin su promedio.
function trozo(v, x0, paso, mod, sal) {
  const n = mod * POR; let med = 0;
  for (let i = 0; i < n; i++) {
    const x = x0 + (i + 0.5) * paso / POR, j = Math.floor(x);
    const y = j < 0 ? v[0] : j >= v.length - 1 ? v[v.length - 1] : v[j] + (v[j + 1] - v[j]) * (x - j);
    sal[i] = -y; med += -y;
  }
  med /= n; let e = 0;
  for (let i = 0; i < n; i++) { sal[i] -= med; e += sal[i] * sal[i]; }
  return e;
}
// Qué parte de lo que se ve NO explica el molde (0 = calca). amp: contraste esperado.
function resto(s, es, { m, e }, n, amp) {
  let c = 0; for (let i = 0; i < n; i++) c += s[i] * m[i];
  const k = Math.max(amp * 0.6, Math.min(amp * 1.5, c / e));
  return Math.max(0, es - 2 * k * c + k * k * e) / (amp * amp * n);
}

const buf = new Float32Array(7 * POR);
const guarda = (v, x, paso, mol, amp) => resto(buf, trozo(v, x, paso, 5, buf), mol, 5 * POR, amp);
// Dónde cae el módulo m. `comba`: cuánto se corre el centro en un envase curvo o visto de costado.
const lugar = (k, m) => k.x0 + (m + k.comba * 4 * (m / 95) * (1 - m / 95)) * k.paso;
const guardas = (v, k) => {
  const M = moldesDe(k.sigma), p = m => (lugar(k, m + 5) - lugar(k, m)) / 5;
  return guarda(v, lugar(k, -2), k.paso, M.ini, k.amp) + guarda(v, lugar(k, 45), p(45), M.med, k.amp) + guarda(v, lugar(k, 92), k.paso, M.fin, k.amp) + Math.abs(k.comba) * 0.003;
};
function digitos(v, k) {
  const M = moldesDe(k.sigma), izq = [], der = [];
  for (let d = 0; d < 12; d++) {
    const m = d < 6 ? 3 + d * 7 : 50 + (d - 6) * 7, x = lugar(k, m);
    const e = trozo(v, x, (lugar(k, m + 7) - x) / 7, 7, buf), c = q => resto(buf, e, q, 7 * POR, k.amp);
    if (d < 6) izq.push({ L: M.L.map(c), G: M.G.map(c) }); else der.push(M.R.map(c));
  }
  return { izq, der };
}

// Los dos mejores números que cumplen el dígito verificador.
function mejores({ izq, der }) {
  let todos = [];
  for (let p = 0; p < 10; p++) {
    // costo[r]: lo mejor hasta acá con suma parcial r (módulo 10). Se guardan dos por casillero.
    let est = Array.from({ length: 10 }, () => []); est[p].push({ c: 0, t: String(p) });
    for (let d = 0; d < 12; d++) {
      const cs = d < 6 ? izq[d][PARIDAD[p][d]] : der[d - 6], peso = d % 2 ? 1 : 3;
      const sig = Array.from({ length: 10 }, () => []);
      for (let r = 0; r < 10; r++) for (const q of est[r]) for (let n = 0; n < 10; n++) sig[(r + n * peso) % 10].push({ c: q.c + cs[n], t: q.t + n });
      est = sig.map(l => l.sort((a, b) => a.c - b.c).slice(0, 2));
    }
    todos = todos.concat(est[0]);
  }
  return todos.sort((a, b) => a.c - b.c).slice(0, 2);
}

export function leerEAN(v, [a, b]) {
  const orden = [...v.subarray(a, b)].sort((x, y) => x - y);
  const amp0 = orden[Math.floor(orden.length * 0.95)] - orden[Math.floor(orden.length * 0.05)];
  if (amp0 < 8) return null;
  const paso0 = (b - a) / 95;
  if (paso0 < 1) return null;
  let cand = [];
  for (const sigma of [0.35, 0.6, 0.85]) {
    const amp = amp0 * (sigma > 0.8 ? 1.35 : sigma > 0.5 ? 1.12 : 1), M = moldesDe(sigma), ini = [], fin = [];
    for (let i = -4; i <= 4; i += 0.33) {
      ini.push({ x: a + i * paso0, c: guarda(v, a + (i - 2) * paso0, paso0, M.ini, amp) });
      fin.push({ x: b + i * paso0, c: guarda(v, b + (i - 3) * paso0, paso0, M.fin, amp) });
    }
    const top = l => l.sort((x, y) => x.c - y.c).slice(0, 5);
    const f5 = top(fin);
    for (const p of top(ini)) for (const f of f5) {
      const k = { x0: p.x, paso: (f.x - p.x) / 95, sigma, amp }, l = [];
      for (let comba = -2.1; comba <= 2.11; comba += 0.35) l.push({ ...k, comba, c: p.c + f.c + guarda(v, lugar({ ...k, comba }, 45), k.paso, M.med, amp) + Math.abs(comba) * 0.003 });
      cand.push(...l.sort((x, y) => x.c - y.c).slice(0, 2));
    }
  }
  cand = cand.sort((x, y) => x.c - y.c).slice(0, 22);
  let mejor = null;
  const probar = k => {
    const [m1, m2] = mejores(digitos(v, k));
    const r = { ...k, total: m1.c + k.c, costo: m1.c / 12, margen: m2.c - m1.c, texto: m1.t };
    if (!mejor || r.total < mejor.total) mejor = r;
  };
  cand.forEach(probar);
  if (mejor.costo > 0.06) return mejor;
  for (const d of [0.2, 0.1, 0.05]) {
    const u = mejor, x1 = u.x0 + 95 * u.paso;
    for (const [i, j, q] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [1, 1, 0], [-1, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      const x0 = u.x0 + i * d * u.paso, k = { ...u, x0, paso: (x1 + j * d * u.paso - x0) / 95, comba: u.comba + q * d };
      probar({ ...k, c: guardas(v, k) });
    }
  }
  return mejor;
}

// Se acepta solo si calza bien y si el segundo candidato calza claramente peor.
export const confiable = r => r.costo < 0.02 && r.margen > 0.014 && r.margen > r.costo * 6;

export function leerDificil(img) {
  const im = gris(img);
  const tiras = [];
  for (const u of ubicar(im)) {
    const direcciones = [u.ang], cruce = Math.abs(Math.sin(u.eje - u.ang));
    if (cruce > 0.12 && cruce < 0.6) direcciones.push(u.eje);
    for (const dir of direcciones) {
      for (const corrido of [0, 24]) {
        const p = perfil(im, u.cx - Math.sin(u.ang) * corrido, u.cy + Math.cos(u.ang) * corrido, dir, u.ang, 12);
        const t1 = tramo(p), t2 = tramo(p, 0.1);
        const puntos = t1 && [[t1[0], -1], [t1[1], -1], [t1[1], 1], [t1[0], 1]].map(([q, l]) => ({ x: u.cx + Math.cos(dir) * (q - p.medio) - Math.sin(u.ang) * l * 45, y: u.cy + Math.sin(dir) * (q - p.medio) + Math.cos(u.ang) * l * 45 }));
        if (t1 && !corrido) tiras.push({ v: p.v, t: t2 || t1, puntos });
        const tramos = [t1, t2 && t1 && t2[1] - t2[0] > (t1[1] - t1[0]) * 1.08 ? t2 : null].filter(Boolean);
        const inverso = Float32Array.from(p.v).reverse(), fin = p.v.length - 1;
        for (const t of tramos) {
          for (const [v, q] of [[p.v, t], [inverso, [fin - t[1], fin - t[0]]]]) {
            const r = leerEAN(v, q);
            if (r && confiable(r)) return { texto: r.texto, costo: r.costo, margen: r.margen, puntos, tiras };
          }
        }
      }
    }
  }
  return { tiras };
}

// La línea promediada, agrandada y con más definición: le da otra chance al lector común (Code 128 y demás).
export function tiraNitida({ v, t: [a, b] }, fuerza) {
  const K = 3, i0 = Math.max(0, a - 40), i1 = Math.min(v.length - 1, b + 40), n = (i1 - i0) * K, alto = 48;
  const s = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = i0 + i / K, j = Math.floor(x); s[i] = v[j] + ((v[j + 1] ?? v[j]) - v[j]) * (x - j); }
  const r = K * 4, f = new Float32Array(n);
  for (let i = 0; i < n; i++) { let m = 0, c = 0; for (let k = -r; k <= r; k++) { const q = Math.exp(-0.5 * (k / (r / 2)) ** 2); m += s[Math.max(0, Math.min(n - 1, i + k))] * q; c += q; } f[i] = s[i] + fuerza * (s[i] - m / c); }
  let mn = Infinity, mx = -Infinity; for (const x of f) { mn = Math.min(mn, x); mx = Math.max(mx, x); }
  const data = new Uint8ClampedArray(n * alto * 4);
  for (let y = 0; y < alto; y++) for (let x = 0; x < n; x++) { const p = (y * n + x) * 4; data[p] = data[p + 1] = data[p + 2] = (f[x] - mn) * 255 / (mx - mn || 1); data[p + 3] = 255; }
  return { data, width: n, height: alto };
}
