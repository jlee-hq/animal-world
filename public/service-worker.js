const CACHE_NAME = 'little-wild-v4'
const APP_SHELL = [
  '/',
  '/manifest.webmanifest',
  '/little-wild.svg',
  '/animals/triceratops.png',
  '/animals/stegosaurus.png',
  '/animals/brachiosaurus.png',
  '/animals/velociraptor.png',
  '/animals/trex.png',
  '/animals/pteranodon.png',
  '/scenes/dinosaur-valley.webp',
  '/sprites/fern.webp',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(async (cache) => {
        await cache.addAll(APP_SHELL)
        const page = await cache.match('/')
        const markup = await page.text()
        const assets = [...markup.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map((match) => match[1])
        await cache.addAll(assets)
      })
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) void caches.open(CACHE_NAME).then((cache) => cache.put('/', response.clone()))
          return response
        })
        .catch(() => caches.match('/')),
    )
    return
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached
      return fetch(request).then((response) => {
        if (response.ok && response.type === 'basic') {
          void caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()))
        }
        return response
      })
    }),
  )
})
