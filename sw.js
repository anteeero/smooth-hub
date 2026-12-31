// Rete prima, copia salvata se la rete manca: l'app si apre anche offline.
// Le date non passano da qui: le tiene la pagina sul telefono.
const V = 'smooth-v3';
const BASE = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(BASE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('smooth-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || !(u.origin === location.origin || /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok || r.type === 'opaque') { const c = r.clone(); e.waitUntil(caches.open(V).then(x => x.put(e.request, c))); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});

// Notifiche. Il segnale arriva vuoto: qui si leggono i testi dal link salvato sul telefono.
const leggi = async k => { const r = await (await caches.open('stato-smooth')).match('./' + k); return r ? r.json() : null; };
const scrivi = async (k, v) => (await caches.open('stato-smooth')).put('./' + k, new Response(JSON.stringify(v)));
async function avvisa() {
  const mostra = (t, b, tag) => self.registration.showNotification(t, { body: b, tag, icon: 'icons/icon-192.png', lang: 'it' });
  if (await leggi('primo')) { await scrivi('primo', false); return mostra('Notifiche attive', 'Ti avviso qui per le date degli Smooth.', 'prova'); }
  let nuovi = [];
  try {
    const link = await leggi('link'), visto = (await leggi('visto')) || 0;
    const x = await (await fetch(link + (link.includes('?') ? '&' : '?') + 'f=avvisi', { cache: 'no-store', signal: AbortSignal.timeout(20000) })).json();
    nuovi = x.avvisi.filter(a => a.id > visto).slice(-4);
    if (nuovi.length) await scrivi('visto', nuovi[nuovi.length - 1].id);
  } catch {}
  if (!nuovi.length) return mostra('Novità nelle date', 'Apri l’app per vedere il calendario aggiornato.', 'novita');
  for (const a of nuovi) await mostra(a.t, a.b, 'a' + a.id);
}
self.addEventListener('push', e => e.waitUntil(avvisa()));
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then(c => c[0] ? c[0].focus() : self.clients.openWindow('./'))); });
