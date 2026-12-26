// La app abre sin señal: los archivos quedan guardados en el dispositivo.
const CACHE = 'tallercito-2';
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.add('/')).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

async function pagina(req) {
  const c = await caches.open(CACHE);
  const red = fetch(req).then(r => { if (r.ok) c.put('/', r.clone()); return r; });
  const guardada = await c.match('/');
  if (!guardada) return red;
  // Con mala señal no se espera más de 3 segundos.
  return Promise.race([red.catch(() => guardada), new Promise(r => setTimeout(() => r(guardada), 3000))]);
}

async function archivo(req) {
  const c = await caches.open(CACHE);
  const hay = await c.match(req);
  if (hay) return hay;
  const r = await fetch(req);
  if (r.ok) {
    await c.put(req, r.clone());
    const claves = await c.keys();
    // Los nombres cambian en cada versión: se descartan los más viejos.
    if (claves.length > 120) await Promise.all(claves.filter(k => new URL(k.url).pathname !== '/').slice(0, 40).map(k => c.delete(k)));
  }
  return r;
}

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // La página del cliente (presupuesto.html) va siempre directo: si se guardara acá, taparía la app.
  if (e.request.mode === 'navigate') { if (u.pathname === '/') e.respondWith(pagina(e.request)); }
  else if (/^\/(assets|modelos)\//.test(u.pathname)) e.respondWith(archivo(e.request));
});
