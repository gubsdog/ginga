// Guarda os arquivos do Ginga para abrir com internet fraca. Sempre tenta a versão mais nova primeiro.
const CACHE = 'ginga-v8';
const FILES = ["./", "index.html", "config.js", "supabase.js", "assets.js", "app.js", "app.css", "manifest.webmanifest", "icon-192.png", "icon-512.png", "tpl/Abertura.html", "tpl/Apresentacao1.html", "tpl/Apresentacao2.html", "tpl/Apresentacao3.html", "tpl/Apresentacao4.html", "tpl/Apresentacao5.html", "tpl/Bau-Abrindo.html", "tpl/Bau-Fechado.html", "tpl/Carregando.html", "tpl/Erro.html", "tpl/Instalar-Android.html", "tpl/Instalar-iPhone.html", "tpl/Liga-Boasvindas.html", "tpl/Notificacao.html", "tpl/Protetor-Ganho.html", "tpl/Relampago-Alerta.html", "tpl/Sem-Internet.html", "tpl/Sequencia-Perdida.html", "tpl/Sequencia-Salva.html"];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('ginga-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url);
  if (q.method !== 'GET' || u.origin !== location.origin) return; // login e dados vão direto para o Supabase
  e.respondWith(fetch(q.mode === 'navigate' ? q.url : q, { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(q, c)); } return r; })
    .catch(() => caches.match(q, { ignoreSearch: true }).then(r => r || (q.mode === 'navigate' ? caches.match('./') : Response.error()))));
});

// Avisos no celular: o Supabase manda, o celular mostra.
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Ginga', {
    body: d.body || '', icon: 'icon-192.png', badge: 'icon-192.png', tag: d.tag || 'ginga', data: { url: d.url || './' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const c = cs.find(x => x.url.startsWith(self.registration.scope));
    if (c) { c.postMessage({ ginga: 'ir', url }); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
