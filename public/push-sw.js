// Se carga dentro del service worker (vite.config.ts › workbox.importScripts).
// El servidor solo dice «ya»: el texto se pone aquí.
self.addEventListener('push', (e) => {
  e.waitUntil(self.registration.showNotification('Descanso terminado', {
    body: 'A por la siguiente serie.',
    icon: 'icons/icon-192.png',
    tag: 'descanso',
    renotify: true,
  }))
})

// Tocar el aviso trae la app al frente donde la dejaste, o la abre.
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    .then((v) => (v[0] ? v[0].focus() : self.clients.openWindow(self.registration.scope))))
})
