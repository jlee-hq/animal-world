const CACHE_NAME = 'little-wild-v28'
// Resolve paths against the worker's own folder so the app works under any base path (e.g. GitHub Pages)
const ROOT = new URL('./', self.location).href
const ANIMAL_MASKS = {
  triceratops: ['body', 'head', 'legFarBack', 'legFarFront', 'legNearBack', 'legNearFront'],
  stegosaurus: ['body', 'tail', 'legFarBack', 'legFarFront', 'legNearBack', 'legNearFront'],
  brachiosaurus: ['body', 'neck', 'legFarBack', 'legFarFront', 'legNearBack', 'legNearFront'],
  velociraptor: ['body', 'legFar', 'legNear'],
  trex: ['body', 'legFar', 'legNear', 'head', 'headRoar'],
  pteranodon: ['body', 'wingFar', 'wingNear'],
  seaturtle: ['body', 'rearFlipper', 'frontFlipper'],
  crab: ['body', 'legLeft1', 'legLeft2', 'legLeft3', 'legRight1', 'legRight2', 'legRight3'],
  shark: ['body', 'tail'],
  whale: ['body', 'flukes'],
  octopus: ['body'],
  jellyfish: ['body', 'bell', 'tentacles'],
}
const ANIMAL_FILES = Object.entries(ANIMAL_MASKS).flatMap(([id, parts]) => [
  ...['original', 'original-hd', 'fixed', 'fixed-hd', 'shade', 'shade-hd', 'thumb'].map((file) => `animals/${id}/${file}.webp`),
  ...parts.map((part) => `animals/${id}/mask-${part}.webp`),
  ...(['shark', 'whale', 'octopus', 'jellyfish'].includes(id) ? parts.map((part) => `animals/${id}/mask-${part}-hd.webp`) : []),
  ...(id === 'trex' ? ['animals/trex/roar-original.webp', 'animals/trex/roar-fixed.webp', 'animals/trex/roar-shade.webp'] : []),
  ...(id === 'pteranodon' ? ['animals/pteranodon/teal.webp'] : []),
])
const APP_SHELL = [
  ROOT,
  'manifest.webmanifest',
  'little-wild.svg',
  'scenes/dinosaur-valley.webp',
  'scenes/ocean.webp',
  'sprites/fern.webp',
  ...ANIMAL_FILES,
].map((path) => new URL(path, ROOT).href)

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(async (cache) => {
        await cache.addAll(APP_SHELL)
        const page = await cache.match(ROOT)
        const markup = await page.text()
        const assets = [...markup.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map((match) => new URL(match[1], ROOT).href)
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
          if (response.ok) void caches.open(CACHE_NAME).then((cache) => cache.put(ROOT, response.clone()))
          return response
        })
        .catch(() => caches.match(ROOT)),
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
