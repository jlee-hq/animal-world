import { ANIMAL_SPECS, BRACHIOSAURUS, PTERANODON, STEGOSAURUS, TREX, TRICERATOPS, type AnimalId, type AnimalSpec } from './animalSpecs'
import { GENERATED_ANIMALS } from './animals.generated'

export type { AnimalId, PartSpec } from './animalSpecs'
export type RasterAnimal = AnimalSpec & { thumb: string }
export type AnimalPartId = 'body' | string
export type PixelBounds = [number, number, number, number]
export type GeneratedPart = {
  id: AnimalPartId
  file: string
  bbox: PixelBounds
  pivot?: { x: number; y: number }
  motion?: 'leg' | 'wing'
  phase?: number
  layer: 'behind' | 'body' | 'front'
}
type GeneratedAnimal = {
  width: number
  height: number
  original: string
  fixed: string
  shade: string
  light: string
  thumb: string
  teal?: string
  parts: GeneratedPart[]
  files: string[]
}

export type RasterPartImage = {
  id: AnimalPartId
  image: string
  x: number
  y: number
  w: number
  h: number
  pivot?: { x: number; y: number }
  mask?: string
  fullImage?: boolean
}
export type Creation = { id: string; animalId: AnimalId; parts: RasterPartImage[] }
export type AmbientAnimal = { id: string; animalId: AnimalId; parts: RasterPartImage[] }
export type DerivedAnimal = {
  width: number
  height: number
  original: HTMLImageElement
  fixed: HTMLImageElement
  shade: HTMLImageElement
  light: HTMLImageElement
  parts: GeneratedPart[]
  masks: Map<AnimalPartId, HTMLImageElement>
  loadMasks: () => Promise<void>
  dispose: () => void
}

const manifest = GENERATED_ANIMALS as unknown as Record<AnimalId, GeneratedAnimal>
const BASE_URL = import.meta.env.BASE_URL

export const ANIMALS: RasterAnimal[] = ANIMAL_SPECS.map((animal) => ({
  ...animal,
  thumb: `${BASE_URL}animals/${animal.id}/${manifest[animal.id].thumb}`,
}))

export { BRACHIOSAURUS, PTERANODON, STEGOSAURUS, TREX, TRICERATOPS }

export function getAnimal(id: AnimalId) {
  return ANIMALS.find((animal) => animal.id === id) ?? ANIMALS[0]
}

export function getGeneratedAnimal(id: AnimalId) {
  return manifest[id]
}

export function animalAssetUrl(id: AnimalId, file: string) {
  return `${BASE_URL}animals/${id}/${file}`
}

function canvas(width: number, height: number) {
  const result = document.createElement('canvas')
  result.width = width
  result.height = height
  return result
}

function context(item: HTMLCanvasElement) {
  const value = item.getContext('2d')
  if (!value) throw new Error('Canvas 2D context is unavailable')
  return value
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.decoding = 'async'
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(`Unable to load ${src}`))
    image.src = src
  })
}

function canvasBlob(target: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => {
    target.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('Unable to encode animal part'))
    }, 'image/png')
  })
}

export async function loadAnimal(animal: RasterAnimal): Promise<DerivedAnimal> {
  const generated = manifest[animal.id]
  const [original, fixed, shade, light] = await Promise.all([
    loadImage(animalAssetUrl(animal.id, generated.original)),
    loadImage(animalAssetUrl(animal.id, generated.fixed)),
    loadImage(animalAssetUrl(animal.id, generated.shade)),
    loadImage(animalAssetUrl(animal.id, generated.light)),
  ])
  const masks = new Map<AnimalPartId, HTMLImageElement>()
  let masksPromise: Promise<void> | null = null
  const asset: DerivedAnimal = {
    width: generated.width,
    height: generated.height,
    original,
    fixed,
    shade,
    light,
    parts: generated.parts,
    masks,
    loadMasks() {
      if (!masksPromise) {
        masksPromise = Promise.all(generated.parts.map(async (part) => {
          masks.set(part.id, await loadImage(animalAssetUrl(animal.id, part.file)))
        })).then(() => undefined)
      }
      return masksPromise
    },
    dispose() {
      for (const image of [original, fixed, shade, light, ...masks.values()]) image.src = ''
      masks.clear()
    },
  }
  return asset
}

export function composeDerived(
  derived: DerivedAnimal,
  paint: CanvasImageSource | null,
  fill: string | undefined,
  animal: RasterAnimal,
) {
  const output = canvas(derived.width, derived.height)
  const ctx = context(output)
  ctx.fillStyle = fill ?? animal.baseColor
  ctx.fillRect(0, 0, derived.width, derived.height)
  ctx.globalCompositeOperation = 'destination-in'
  ctx.drawImage(derived.original, 0, 0, derived.width, derived.height)
  ctx.globalCompositeOperation = 'source-over'
  if (paint) {
    const clipped = canvas(derived.width, derived.height)
    const clipContext = context(clipped)
    clipContext.drawImage(paint, 0, 0, derived.width, derived.height)
    clipContext.globalCompositeOperation = 'destination-in'
    clipContext.drawImage(derived.original, 0, 0, derived.width, derived.height)
    ctx.drawImage(clipped, 0, 0)
  }
  ctx.globalCompositeOperation = 'multiply'
  ctx.drawImage(derived.shade, 0, 0, derived.width, derived.height)
  ctx.globalCompositeOperation = 'screen'
  ctx.globalAlpha = 0.5
  ctx.drawImage(derived.light, 0, 0, derived.width, derived.height)
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
  ctx.drawImage(derived.fixed, 0, 0, derived.width, derived.height)
  return output
}

export async function splitAnimal(
  source: CanvasImageSource,
  derived: DerivedAnimal,
): Promise<RasterPartImage[]> {
  await derived.loadMasks()
  const parts: RasterPartImage[] = []
  for (const part of derived.parts) {
    const [x, y, width, height] = part.bbox
    const cropped = canvas(width, height)
    const ctx = context(cropped)
    ctx.drawImage(source, x, y, width, height, 0, 0, width, height)
    ctx.globalCompositeOperation = 'destination-in'
    ctx.drawImage(derived.masks.get(part.id)!, 0, 0, width, height)
    parts.push({
      id: part.id,
      image: URL.createObjectURL(await canvasBlob(cropped)),
      x,
      y,
      w: width,
      h: height,
      pivot: part.pivot,
    })
  }
  return parts
}

function ambientParts(animal: RasterAnimal, imageFile: string): RasterPartImage[] {
  return manifest[animal.id].parts.map((part) => {
    const [x, y, w, h] = part.bbox
    return {
      id: part.id,
      image: animalAssetUrl(animal.id, imageFile),
      x,
      y,
      w,
      h,
      pivot: part.pivot,
      mask: animalAssetUrl(animal.id, part.file),
      fullImage: true,
    }
  })
}

export function prepareAmbientAssets(includeTrex: boolean): AmbientAnimal[] {
  const ground = [TRICERATOPS, STEGOSAURUS, BRACHIOSAURUS, ...(includeTrex ? [TREX] : [])]
    .map((animal) => ({ id: `ambient-${animal.id}`, animalId: animal.id, parts: ambientParts(getAnimal(animal.id), 'original.webp') }))
  return [
    ...ground,
    { id: 'ambient-pteranodon-orange', animalId: PTERANODON.id, parts: ambientParts(getAnimal(PTERANODON.id), 'original.webp') },
    { id: 'ambient-pteranodon-teal', animalId: PTERANODON.id, parts: ambientParts(getAnimal(PTERANODON.id), manifest.pteranodon.teal!) },
  ]
}
