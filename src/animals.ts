export type CutRegion = {
  cut: [[number, number], [number, number]]
  side: 1 | -1
  bbox?: [number, number, number, number]
}
export type PartRegion = [number, number][] | CutRegion
export type PartSpec = {
  id: string
  region: PartRegion
  pivot: { x: number; y: number }
  motion: 'leg' | 'wing'
  phase: number
  layer: 'behind' | 'front'
  overlap?: number
}

export type RasterAnimal = {
  id: 'triceratops' | 'stegosaurus' | 'brachiosaurus' | 'velociraptor' | 'trex' | 'pteranodon'
  name: string
  src: string
  width: 1536
  height: 1024
  baseColor: '#ffffff'
  habitat: 'ground' | 'sky'
  scale: number
  walkSpeed: number
  biped: boolean
  parts: PartSpec[]
}

export type AnimalId = RasterAnimal['id']
export type AnimalPartId = 'body' | string
export type RasterPartImage = {
  id: AnimalPartId
  image: string
  x: number
  y: number
  w: number
  h: number
  pivot?: { x: number; y: number }
}
export type Creation = { id: string; animalId: AnimalId; parts: RasterPartImage[] }
export type AmbientAnimal = { id: string; animalId: AnimalId; fill?: string; parts: RasterPartImage[] }
export type PreparedAnimalAssets = { animals: Record<AnimalId, DerivedAnimal>; ambient: AmbientAnimal[] }
export type DerivedAnimal = {
  image: HTMLImageElement
  original: HTMLCanvasElement
  originalDataUrl: string
  alpha: HTMLCanvasElement
  fixed: HTMLCanvasElement
  shade: HTMLCanvasElement
  light: HTMLCanvasElement
  base: HTMLCanvasElement
  partMasks: Map<AnimalPartId, HTMLCanvasElement>
  overlapMasks: Map<AnimalPartId, HTMLCanvasElement>
}

export const TRICERATOPS: RasterAnimal = {
  id: 'triceratops',
  name: 'Triceratops',
  src: `${import.meta.env.BASE_URL}animals/triceratops.png`,
  width: 1536,
  height: 1024,
  baseColor: '#ffffff',
  habitat: 'ground',
  scale: 1,
  walkSpeed: 1,
  biped: false,
  parts: [
    { id: 'legFarBack', region: [[300, 692], [457, 692], [457, 1024], [300, 1024]], pivot: { x: 394.5, y: 716 }, motion: 'leg', phase: 0, layer: 'behind' },
    { id: 'legFarFront', region: [[979, 692], [1156, 692], [1156, 1024], [979, 1024]], pivot: { x: 1035, y: 716 }, motion: 'leg', phase: Math.PI, layer: 'behind' },
    { id: 'legNearBack', region: [[457, 692], [613, 692], [613, 1024], [457, 1024]], pivot: { x: 526.5, y: 716 }, motion: 'leg', phase: Math.PI, layer: 'behind' },
    { id: 'legNearFront', region: [[815, 692], [974, 692], [974, 1024], [815, 1024]], pivot: { x: 877, y: 716 }, motion: 'leg', phase: 0, layer: 'behind' },
  ],
}

export const PTERANODON: RasterAnimal = {
  id: 'pteranodon',
  name: 'Pteranodon',
  src: `${import.meta.env.BASE_URL}animals/pteranodon.png`,
  width: 1536,
  height: 1024,
  baseColor: '#ffffff',
  habitat: 'sky',
  scale: 1,
  walkSpeed: 1,
  biped: false,
  parts: [
    {
      id: 'wingFar',
      region: { cut: [[745, 405], [855, 595]], side: -1, bbox: [80, 20, 920, 740] },
      pivot: { x: 800, y: 500 },
      motion: 'wing',
      phase: 0,
      layer: 'behind',
    },
    {
      id: 'wingNear',
      region: { cut: [[955, 516], [813, 684]], side: 1, bbox: [740, 520, 1450, 1024] },
      pivot: { x: 884, y: 600 },
      motion: 'wing',
      phase: Math.PI,
      layer: 'front',
    },
  ],
}

export const STEGOSAURUS: RasterAnimal = {
  id: 'stegosaurus',
  name: 'Stegosaurus',
  src: `${import.meta.env.BASE_URL}animals/stegosaurus.png`,
  width: 1536,
  height: 1024,
  baseColor: '#ffffff',
  habitat: 'ground',
  scale: 1,
  walkSpeed: 1,
  biped: false,
  parts: [
    { id: 'legFarBack', region: [[346, 716], [495, 716], [495, 1024], [346, 1024]], pivot: { x: 423.5, y: 740 }, motion: 'leg', phase: 0, layer: 'behind', overlap: 24 },
    { id: 'legNearBack', region: [[521, 716], [685, 716], [685, 1024], [521, 1024]], pivot: { x: 589.5, y: 740 }, motion: 'leg', phase: Math.PI, layer: 'behind', overlap: 24 },
    { id: 'legNearFront', region: [[855, 716], [1011, 716], [1011, 1024], [855, 1024]], pivot: { x: 921, y: 740 }, motion: 'leg', phase: 0, layer: 'behind', overlap: 24 },
    { id: 'legFarFront', region: [[1016, 716], [1178, 716], [1178, 1024], [1016, 1024]], pivot: { x: 1068.5, y: 740 }, motion: 'leg', phase: Math.PI, layer: 'behind', overlap: 24 },
  ],
}

export const BRACHIOSAURUS: RasterAnimal = {
  id: 'brachiosaurus',
  name: 'Brachiosaurus',
  src: `${import.meta.env.BASE_URL}animals/brachiosaurus.png`,
  width: 1536,
  height: 1024,
  baseColor: '#ffffff',
  habitat: 'ground',
  scale: 1.15,
  walkSpeed: 0.8,
  biped: false,
  parts: [
    { id: 'legFarBack', region: [[362, 816], [512, 816], [512, 1024], [362, 1024]], pivot: { x: 454, y: 840 }, motion: 'leg', phase: 0, layer: 'behind', overlap: 24 },
    { id: 'legNearBack', region: [[515, 816], [664, 816], [664, 1024], [515, 1024]], pivot: { x: 586.5, y: 840 }, motion: 'leg', phase: Math.PI, layer: 'behind', overlap: 24 },
    { id: 'legNearFront', region: [[878, 816], [1005, 816], [1005, 1024], [878, 1024]], pivot: { x: 938, y: 840 }, motion: 'leg', phase: 0, layer: 'behind', overlap: 24 },
    { id: 'legFarFront', region: [[1020, 816], [1144, 816], [1144, 1024], [1020, 1024]], pivot: { x: 1060, y: 840 }, motion: 'leg', phase: Math.PI, layer: 'behind', overlap: 24 },
  ],
}

export const VELOCIRAPTOR: RasterAnimal = {
  id: 'velociraptor',
  name: 'Velociraptor',
  src: `${import.meta.env.BASE_URL}animals/velociraptor.png`,
  width: 1536,
  height: 1024,
  baseColor: '#ffffff',
  habitat: 'ground',
  scale: 0.72,
  walkSpeed: 1.4,
  biped: true,
  parts: [
    { id: 'legFar', region: [[485, 642], [776, 642], [776, 1024], [485, 1024]], pivot: { x: 687.5, y: 670 }, motion: 'leg', phase: 0, layer: 'behind', overlap: 28 },
    { id: 'legNear', region: [[824, 642], [1079, 642], [1079, 1024], [824, 1024]], pivot: { x: 910.5, y: 670 }, motion: 'leg', phase: Math.PI, layer: 'behind', overlap: 28 },
  ],
}

export const TREX: RasterAnimal = {
  id: 'trex',
  name: 'T. rex',
  src: `${import.meta.env.BASE_URL}animals/trex.png`,
  width: 1536,
  height: 1024,
  baseColor: '#ffffff',
  habitat: 'ground',
  scale: 1,
  walkSpeed: 1,
  biped: true,
  parts: [
    { id: 'legFar', region: [[429, 662], [782, 662], [782, 1024], [429, 1024]], pivot: { x: 652, y: 690 }, motion: 'leg', phase: 0, layer: 'behind', overlap: 28 },
    { id: 'legNear', region: [[852, 662], [1136, 662], [1136, 1024], [852, 1024]], pivot: { x: 942.5, y: 690 }, motion: 'leg', phase: Math.PI, layer: 'behind', overlap: 28 },
  ],
}

export const ANIMALS: RasterAnimal[] = [TRICERATOPS, STEGOSAURUS, BRACHIOSAURUS, VELOCIRAPTOR, TREX, PTERANODON]

export function getAnimal(id: AnimalId) {
  return ANIMALS.find((animal) => animal.id === id) ?? TRICERATOPS
}

const caches = new Map<AnimalId, Promise<DerivedAnimal>>()
let variantsPromise: Promise<PreparedAnimalAssets> | undefined
const canvas = (w: number, h: number) => {
  const result = document.createElement('canvas')
  result.width = w
  result.height = h
  return result
}
const context = (item: HTMLCanvasElement) => {
  const value = item.getContext('2d', { willReadFrequently: true })
  if (!value) throw new Error('Canvas 2D context is unavailable')
  return value
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(`Unable to load ${src}`))
    image.src = src
  })
}

function contains(point: [number, number], polygon: [number, number][]) {
  let inside = false
  const [x, y] = point
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const [xi, yi] = polygon[i]
    const [xj, yj] = polygon[j]
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

function isCutRegion(region: PartRegion): region is CutRegion {
  return !Array.isArray(region)
}

type PartMaskResult = { mask: HTMLCanvasElement; overlap: HTMLCanvasElement }

function partMask(alpha: Uint8ClampedArray, animal: RasterAnimal, part: PartSpec): PartMaskResult {
  const result = canvas(animal.width, animal.height)
  const ctx = context(result)
  const pixels = ctx.createImageData(animal.width, animal.height)
  const overlap = canvas(animal.width, animal.height)
  const overlapPixels = context(overlap).createImageData(animal.width, animal.height)
  const cutRegion = isCutRegion(part.region) ? part.region : null
  const polygon = cutRegion ? null : part.region as [number, number][]
  const bbox = cutRegion?.bbox
  const minX = Math.max(0, Math.floor(bbox?.[0] ?? (polygon ? Math.min(...polygon.map(([x]) => x)) : 0)))
  const minY = Math.max(0, Math.floor(bbox?.[1] ?? (polygon ? Math.min(...polygon.map(([, y]) => y)) : 0)))
  const maxX = Math.min(animal.width - 1, Math.ceil(bbox?.[2] ?? (polygon ? Math.max(...polygon.map(([x]) => x)) : animal.width - 1)))
  const maxY = Math.min(animal.height - 1, Math.ceil(bbox?.[3] ?? (polygon ? Math.max(...polygon.map(([, y]) => y)) : animal.height - 1)))
  let cutLength = 1
  let cutX = 0
  let cutY = 0
  let cutDx = 0
  let cutDy = 0
  if (cutRegion) {
    [[cutX, cutY], [cutDx, cutDy]] = cutRegion.cut
    cutDx -= cutX
    cutDy -= cutY
    cutLength = Math.hypot(cutDx, cutDy)
  }
  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      let bodySideDistance = 0
      if (cutRegion) {
        const signedDistance = (((x + 0.5 - cutX) * cutDy - (y + 0.5 - cutY) * cutDx) / cutLength) * cutRegion.side
        if (signedDistance < -20) continue
        bodySideDistance = signedDistance
      } else if (!contains([x + 0.5, y + 0.5], polygon!)) continue
      const i = y * animal.width + x
      pixels.data[i * 4 + 3] = alpha[i * 4 + 3]
      if ((cutRegion && bodySideDistance < 0)
        || (part.overlap && y < part.pivot.y && y >= part.pivot.y - part.overlap)) {
        overlapPixels.data[i * 4 + 3] = alpha[i * 4 + 3]
      }
    }
  }
  ctx.putImageData(pixels, 0, 0)
  context(overlap).putImageData(overlapPixels, 0, 0)
  return { mask: result, overlap }
}

function bodyMask(
  alpha: Uint8ClampedArray,
  partMasks: Map<AnimalPartId, HTMLCanvasElement>,
  overlapMasks: Map<AnimalPartId, HTMLCanvasElement>,
  animal: RasterAnimal,
) {
  const result = canvas(animal.width, animal.height)
  const ctx = context(result)
  const pixels = ctx.createImageData(animal.width, animal.height)
  const regions = [...partMasks.entries()]
    .filter(([id]) => id !== 'body')
    .map(([id, mask]) => ({
      region: context(mask).getImageData(0, 0, animal.width, animal.height).data,
      overlap: overlapMasks.get(id) ? context(overlapMasks.get(id)!).getImageData(0, 0, animal.width, animal.height).data : null,
    }))
  for (let i = 0; i < animal.width * animal.height; i += 1) {
    const p = i * 4
    if (regions.some(({ region, overlap }) => region[p + 3] > 0 && !overlap?.[p + 3])) continue
    pixels.data[p + 3] = alpha[p + 3]
  }
  ctx.putImageData(pixels, 0, 0)
  return result
}

function orderedPartIds(animal: RasterAnimal): AnimalPartId[] {
  return [
    ...animal.parts.filter((part) => part.layer === 'behind').map((part) => part.id),
    'body',
    ...animal.parts.filter((part) => part.layer === 'front').map((part) => part.id),
  ]
}

async function derive(animal: RasterAnimal): Promise<DerivedAnimal> {
  const image = await loadImage(animal.src)
  const source = canvas(animal.width, animal.height)
  const sourceContext = context(source)
  sourceContext.drawImage(image, 0, 0, animal.width, animal.height)
  const pixels = sourceContext.getImageData(0, 0, animal.width, animal.height)
  const data = pixels.data
  const length = animal.width * animal.height
  for (let i = 0; i < length; i += 1) {
    if (data[i * 4 + 3] < 8) data[i * 4 + 3] = 0
  }
  const partMasks = new Map<AnimalPartId, HTMLCanvasElement>()
  const overlapMasks = new Map<AnimalPartId, HTMLCanvasElement>()
  for (const part of animal.parts) {
    const masks = partMask(data, animal, part)
    partMasks.set(part.id, masks.mask)
    if (isCutRegion(part.region) || part.overlap) overlapMasks.set(part.id, masks.overlap)
  }
  const alpha = canvas(animal.width, animal.height)
  context(alpha).putImageData(pixels, 0, 0)
  partMasks.set('body', bodyMask(data, partMasks, overlapMasks, animal))

  const histogram = new Uint32Array(256)
  const detailHistogram = new Uint32Array(256)
  const luminance = new Uint8Array(length)
  const fixedCore = new Uint8Array(length)
  const detail = new Uint8Array(length)
  const farLegPixels = new Uint8Array(length)
  const farLegShade = new Uint8Array(length)
  const farParts = animal.parts.filter((part) => part.motion === 'leg' && part.id.startsWith('legFar'))
  for (const part of farParts) {
    const mask = context(partMasks.get(part.id)!).getImageData(0, 0, animal.width, animal.height).data
    for (let y = 0; y < animal.height; y += 1) {
      for (let x = 0; x < animal.width; x += 1) {
        const i = y * animal.width + x
        if (mask[i * 4 + 3] === 0) continue
        if (y >= part.pivot.y) farLegPixels[i] = 1
      }
    }
  }
  const farLegHistogram = new Uint32Array(256)
  for (let i = 0; i < length; i += 1) {
    const p = i * 4
    const a = data[p + 3] < 8 ? 0 : data[p + 3]
    data[p + 3] = a
    if (!a) continue
    const r = data[p] / 255
    const g = data[p + 1] / 255
    const b = data[p + 2] / 255
    const l = Math.round((0.2126 * r + 0.7152 * g + 0.0722 * b) * 255)
    const max = Math.max(data[p], data[p + 1], data[p + 2])
    const sat = max ? (max - Math.min(data[p], data[p + 1], data[p + 2])) / max : 0
    luminance[i] = l
    if (l < 56 || (l > 235 && sat < 0.08)) fixedCore[i] = 1
    else if (l > 191 && sat < 0.35) {
      detail[i] = 1
      detailHistogram[l] += 1
    } else {
      histogram[l] += 1
      if (farLegPixels[i]) farLegHistogram[l] += 1
    }
  }
  const median = (values: Uint32Array, fallback: number) => {
    let count = 0
    for (const n of values) count += n
    let seen = 0
    for (let i = 0; i < values.length; i += 1) {
      seen += values[i]
      if (seen >= count / 2) return i
    }
    return fallback
  }
  const detailRef = median(detailHistogram, 220)
  const ref = median(histogram, 112)
  const farLegRef = median(farLegHistogram, ref)
  const farLegMinimum = Math.max(0, Math.floor(farLegRef * 0.82))
  const farLegMaximum = Math.min(255, Math.ceil(farLegRef * 1.18))
  const queue = new Int32Array(length)
  const visited = new Uint8Array(length)
  for (const part of farParts) {
    const mask = context(partMasks.get(part.id)!).getImageData(0, 0, animal.width, animal.height).data
    const minY = Math.max(0, Math.floor(part.pivot.y - 160))
    visited.fill(0)
    let head = 0
    let tail = 0
    for (let y = Math.ceil(part.pivot.y); y < animal.height; y += 1) {
      for (let x = 0; x < animal.width; x += 1) {
        const i = y * animal.width + x
        if (!farLegPixels[i] || !mask[i * 4 + 3] || fixedCore[i]
          || luminance[i] < farLegMinimum || luminance[i] > farLegMaximum) continue
        visited[i] = 1
        queue[tail++] = i
      }
    }
    while (head < tail) {
      const i = queue[head++]
      const x = i % animal.width
      const y = Math.floor(i / animal.width)
      for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
        if (!dx && !dy) continue
        const nx = x + dx
        const ny = y + dy
        if (nx < 0 || nx >= animal.width || ny < minY || ny >= animal.height) continue
        const next = ny * animal.width + nx
        if (visited[next] || data[next * 4 + 3] < 8 || fixedCore[next]
          || luminance[next] < farLegMinimum || luminance[next] > farLegMaximum) continue
        visited[next] = 1
        queue[tail++] = next
      }
    }
    for (let i = 0; i < tail; i += 1) farLegShade[queue[i]] = 1
  }
  const fixed = canvas(animal.width, animal.height)
  const shade = canvas(animal.width, animal.height)
  const light = canvas(animal.width, animal.height)
  const fixedData = context(fixed).createImageData(animal.width, animal.height)
  const shadeData = context(shade).createImageData(animal.width, animal.height)
  const lightData = context(light).createImageData(animal.width, animal.height)
  for (let y = 0; y < animal.height; y += 1) for (let x = 0; x < animal.width; x += 1) {
    const i = y * animal.width + x
    const p = i * 4
    const a = data[p + 3]
    if (!a) continue
    let fixedPixel = fixedCore[i]
    if (!fixedPixel) {
      for (let dy = -1; dy <= 1 && !fixedPixel; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
        const nx = x + dx, ny = y + dy
        if (nx >= 0 && nx < animal.width && ny >= 0 && ny < animal.height && fixedCore[ny * animal.width + nx]) fixedPixel = 1
      }
    }
    const target = fixedPixel ? fixedData.data : shadeData.data
    if (fixedCore[i]) {
      target[p] = data[p]; target[p + 1] = data[p + 1]; target[p + 2] = data[p + 2]; target[p + 3] = a
    } else if (fixedPixel) {
      target[p] = target[p + 1] = target[p + 2] = luminance[i]
      target[p + 3] = a
    } else {
      const pixelRef = detail[i] ? detailRef : farLegShade[i] ? farLegRef : ref
      const ratio = Math.min(1, luminance[i] / Math.max(1, pixelRef))
      target[p] = target[p + 1] = target[p + 2] = Math.round(ratio * 255)
      target[p + 3] = a
      const highlight = detail[i] ? 0 : Math.max(0, (luminance[i] - ref) / Math.max(1, 255 - ref))
      lightData.data[p] = lightData.data[p + 1] = lightData.data[p + 2] = Math.round(highlight * 255)
      lightData.data[p + 3] = a
    }
  }
  context(fixed).putImageData(fixedData, 0, 0)
  context(shade).putImageData(shadeData, 0, 0)
  context(light).putImageData(lightData, 0, 0)
  const base = canvas(animal.width, animal.height)
  const baseContext = context(base)
  baseContext.fillStyle = animal.baseColor
  baseContext.fillRect(0, 0, animal.width, animal.height)
  baseContext.globalCompositeOperation = 'destination-in'
  baseContext.drawImage(alpha, 0, 0)
  return { image, original: source, originalDataUrl: source.toDataURL('image/png'), alpha, fixed, shade, light, base, partMasks, overlapMasks }
}

export function loadAnimal(animal: RasterAnimal = TRICERATOPS) {
  let promise = caches.get(animal.id)
  if (!promise) {
    promise = derive(animal)
    caches.set(animal.id, promise)
  }
  return promise
}

export function composeAnimal(paint: CanvasImageSource | null, fill?: string, animal: RasterAnimal = TRICERATOPS) {
  return loadAnimal(animal).then((derived) => composeDerived(derived, paint, fill, animal))
}

export function composeDerived(
  derived: DerivedAnimal,
  paint: CanvasImageSource | null,
  fill?: string,
  animal: RasterAnimal = TRICERATOPS,
) {
  const output = canvas(animal.width, animal.height)
  const ctx = context(output)
  if (fill && fill !== animal.baseColor) {
    ctx.fillStyle = fill
    ctx.fillRect(0, 0, animal.width, animal.height)
    ctx.globalCompositeOperation = 'destination-in'
    ctx.drawImage(derived.alpha, 0, 0)
    ctx.globalCompositeOperation = 'source-over'
  } else ctx.drawImage(derived.base, 0, 0)
  if (paint) {
    const clipped = canvas(animal.width, animal.height)
    const clipContext = context(clipped)
    clipContext.drawImage(paint, 0, 0, animal.width, animal.height)
    clipContext.globalCompositeOperation = 'destination-in'
    clipContext.drawImage(derived.alpha, 0, 0)
    ctx.drawImage(clipped, 0, 0)
  }
  ctx.globalCompositeOperation = 'multiply'
  ctx.drawImage(derived.shade, 0, 0)
  ctx.globalCompositeOperation = 'screen'
  ctx.globalAlpha = 0.5
  ctx.drawImage(derived.light, 0, 0)
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
  ctx.drawImage(derived.fixed, 0, 0)
  return output
}

export function splitAnimal(
  source: CanvasImageSource,
  derived: DerivedAnimal,
  animal: RasterAnimal = TRICERATOPS,
): RasterPartImage[] {
  const full = canvas(animal.width, animal.height)
  context(full).drawImage(source, 0, 0, animal.width, animal.height)
  return orderedPartIds(animal).map((id) => {
    const mask = derived.partMasks.get(id)!
    const pixels = context(mask).getImageData(0, 0, animal.width, animal.height).data
    let x0: number = animal.width
    let y0: number = animal.height
    let x1 = 0
    let y1 = 0
    for (let i = 0; i < pixels.length; i += 4) if (pixels[i + 3]) {
      const x = ((i / 4) % animal.width), y = Math.floor(i / 4 / animal.width)
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y)
    }
    const w = x1 - x0 + 1, h = y1 - y0 + 1
    const cropped = canvas(w, h), c = context(cropped)
    c.drawImage(full, x0, y0, w, h, 0, 0, w, h)
    c.globalCompositeOperation = 'destination-in'
    c.drawImage(mask, x0, y0, w, h, 0, 0, w, h)
    const scaled = canvas(Math.ceil(w / 2), Math.ceil(h / 2))
    context(scaled).drawImage(cropped, 0, 0, scaled.width, scaled.height)
    const part = animal.parts.find((item) => item.id === id)
    return { id, image: scaled.toDataURL('image/png'), x: x0, y: y0, w, h, pivot: part?.pivot }
  })
}

export function prepareAnimalAssets() {
  if (!variantsPromise) {
    variantsPromise = Promise.all(ANIMALS.map((animal) => loadAnimal(animal))).then((derived) => {
      const animals = Object.fromEntries(ANIMALS.map((animal, index) => [animal.id, derived[index]])) as Record<AnimalId, DerivedAnimal>
      const byId = Object.fromEntries(ANIMALS.map((animal, index) => [animal.id, { animal, derived: derived[index] }]))
      const ambient: AmbientAnimal[] = [TRICERATOPS, STEGOSAURUS, BRACHIOSAURUS, TREX].map((animal) => {
        const assets = byId[animal.id] as { animal: RasterAnimal; derived: DerivedAnimal }
        return {
          id: `ambient-${animal.id}`,
          animalId: animal.id,
          parts: splitAnimal(assets.derived.original, assets.derived, animal),
        }
      })
      const pteranodon = byId.pteranodon as { animal: RasterAnimal; derived: DerivedAnimal }
      ambient.push(
        { id: 'ambient-pteranodon-orange', animalId: 'pteranodon', parts: splitAnimal(pteranodon.derived.original, pteranodon.derived, PTERANODON) },
        { id: 'ambient-pteranodon-teal', animalId: 'pteranodon', fill: '#5fb3b3', parts: splitAnimal(composeDerived(pteranodon.derived, null, '#5fb3b3', PTERANODON), pteranodon.derived, PTERANODON) },
      )
      return { animals, ambient }
    })
  }
  return variantsPromise
}
