// Notificações do app do Armazém (só isso: não guarda páginas em cache)
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch (x) {}
  e.waitUntil(self.registration.showNotification(d.titulo || 'Armazém', { body: d.texto || '', icon: '/icon-192.png', badge: '/icon-192.png', tag: 'aviso-' + (d.id || Date.now()), data: { url: '/app/#/avisos' }, lang: 'pt-BR' }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const abas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true }), aba = abas.find(c => c.url.includes('/app'));
    if (aba) { await aba.focus(); return aba.navigate(e.notification.data.url).catch(() => {}); }
    return self.clients.openWindow(e.notification.data.url);
  })());
});
