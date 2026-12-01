import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { ANIMAL_SPECS, type AnimalId, type AnimalSpec, type PartSpec } from '../src/animalSpecs.ts'
import { deriveLayers, type PixelBounds } from '../src/deriveLayers.ts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const sourceDirectory = path.join(root, 'art', 'animals')
const outputDirectory = path.join(root, 'public', 'animals')
const manifestPath = path.join(root, 'src', 'animals.generated.ts')
const WIDTH = 768
const HEIGHT = 512

type GeneratedPart = {
  id: string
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

function scalePart(part: PartSpec): PartSpec {
  const point = ([x, y]: [number, number]): [number, number] => [x * 0.5, y * 0.5]
  const region = Array.isArray(part.region)
    ? part.region.map(point)
    : {
        ...part.region,
        cut: part.region.cut.map(point) as [[number, number], [number, number]],
        bbox: part.region.bbox?.map((value) => value * 0.5) as [number, number, number, number] | undefined,
      }
  return {
    ...part,
    region,
    pivot: { x: part.pivot.x * 0.5, y: part.pivot.y * 0.5 },
    overlap: part.overlap === undefined ? undefined : part.overlap * 0.5,
  }
}

function cropRgba(source: Uint8ClampedArray, bounds: PixelBounds, width: number) {
  const [x, y, cropWidth, cropHeight] = bounds
  const output = new Uint8ClampedArray(cropWidth * cropHeight * 4)
  for (let row = 0; row < cropHeight; row += 1) {
    const start = ((y + row) * width + x) * 4
    output.set(source.subarray(start, start + cropWidth * 4), row * cropWidth * 4)
  }
  return output
}

async function writeRgba(
  file: string,
  data: Uint8ClampedArray,
  width: number,
  height: number,
  lossless = false,
  quality = 85,
) {
  const input = Buffer.from(data.buffer, data.byteOffset, data.byteLength)
  await sharp(input, { raw: { width, height, channels: 4 } })
    .webp(lossless ? { lossless: true, effort: 6 } : { quality, alphaQuality: 100 })
    .toFile(file)
}

function tintLayers(alpha: Uint8ClampedArray, layers: ReturnType<typeof deriveLayers>, tint: string) {
  const rgb = tint.slice(1).match(/.{2}/g)?.map((channel) => Number.parseInt(channel, 16)) ?? [95, 179, 179]
  const output = new Uint8ClampedArray(alpha.length)
  for (let i = 0; i < alpha.length; i += 4) {
    const baseAlpha = alpha[i + 3] / 255
    if (!baseAlpha) continue
    let color = rgb.map((channel) => channel / 255)
    const shadeAlpha = layers.shade[i + 3] / 255
    const shade = layers.shade[i] / 255
    color = color.map((channel) => channel * (1 - shadeAlpha + shadeAlpha * shade))
    const lightAlpha = layers.light[i + 3] / 510
    const light = layers.light[i] / 255
    color = color.map((channel) => channel * (1 - lightAlpha) + (1 - (1 - channel) * (1 - light)) * lightAlpha)
    const fixedAlpha = layers.fixed[i + 3] / 255
    for (let channel = 0; channel < 3; channel += 1) {
      const value = layers.fixed[i + channel] * fixedAlpha + color[channel] * 255 * (1 - fixedAlpha)
      output[i + channel] = Math.round(value)
    }
    output[i + 3] = Math.round(255 * baseAlpha)
  }
  return output
}

function partOrder(spec: AnimalSpec) {
  return [
    ...spec.parts.filter((part) => part.layer === 'behind'),
    { id: 'body', layer: 'body' as const },
    ...spec.parts.filter((part) => part.layer === 'front'),
  ]
}

async function bakeAnimal(spec: AnimalSpec): Promise<[AnimalId, GeneratedAnimal]> {
  const source = path.join(sourceDirectory, `${spec.id}.png`)
  const targetDirectory = path.join(outputDirectory, spec.id)
  await fs.mkdir(targetDirectory, { recursive: true })
  const { data, info } = await sharp(source)
    .resize(WIDTH, HEIGHT)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  if (info.width !== WIDTH || info.height !== HEIGHT || info.channels !== 4) {
    throw new Error(`Unexpected resized image shape for ${spec.id}: ${info.width}x${info.height}x${info.channels}`)
  }
  const rgba = new Uint8ClampedArray(data.buffer, data.byteOffset, data.byteLength)
  const layers = deriveLayers(rgba, WIDTH, HEIGHT, { parts: spec.parts.map(scalePart) })
  const normalizedOriginal = new Uint8ClampedArray(rgba)
  for (let i = 3; i < normalizedOriginal.length; i += 4) {
    if (normalizedOriginal[i] < 8) normalizedOriginal[i] = 0
  }

  const files = ['original.webp', 'fixed.webp', 'shade.webp', 'light.webp', 'thumb.webp']
  await Promise.all([
    writeRgba(path.join(targetDirectory, 'original.webp'), normalizedOriginal, WIDTH, HEIGHT),
    writeRgba(path.join(targetDirectory, 'fixed.webp'), layers.fixed, WIDTH, HEIGHT, true),
    writeRgba(path.join(targetDirectory, 'shade.webp'), layers.shade, WIDTH, HEIGHT),
    writeRgba(path.join(targetDirectory, 'light.webp'), layers.light, WIDTH, HEIGHT),
    sharp(source).resize({ width: 320 }).webp({ quality: 82, alphaQuality: 100 }).toFile(path.join(targetDirectory, 'thumb.webp')),
  ])

  if (spec.id === 'pteranodon') {
    await writeRgba(path.join(targetDirectory, 'teal.webp'), tintLayers(layers.alpha, layers, '#5fb3b3'), WIDTH, HEIGHT)
    files.push('teal.webp')
  }

  const parts: GeneratedPart[] = []
  for (const part of partOrder({ ...spec, parts: spec.parts.map(scalePart) })) {
    const file = `mask-${part.id}.webp`
    const bounds = layers.bboxes[part.id]
    const [,, maskWidth, maskHeight] = bounds
    await writeRgba(
      path.join(targetDirectory, file),
      cropRgba(layers.masks[part.id], bounds, WIDTH),
      maskWidth,
      maskHeight,
      true,
    )
    files.push(file)
    parts.push({
      id: part.id,
      file,
      bbox: bounds,
      ...(part.id === 'body' ? {} : {
        pivot: part.pivot,
        motion: part.motion,
        phase: part.phase,
      }),
      layer: part.layer,
    })
  }

  return [spec.id, {
    width: WIDTH,
    height: HEIGHT,
    original: 'original.webp',
    fixed: 'fixed.webp',
    shade: 'shade.webp',
    light: 'light.webp',
    thumb: 'thumb.webp',
    ...(spec.id === 'pteranodon' ? { teal: 'teal.webp' } : {}),
    parts,
    files,
  }]
}

await fs.access(sourceDirectory)
const entries = await Promise.all(ANIMAL_SPECS.map(bakeAnimal))
const generated = Object.fromEntries(entries) as Record<AnimalId, GeneratedAnimal>
const assetPaths = Object.entries(generated).flatMap(([id, animal]) => animal.files.map((file) => `animals/${id}/${file}`))
const manifest = [
  '// generated — do not edit',
  `export const GENERATED_ANIMALS = ${JSON.stringify(generated, null, 2)} as const`,
  '',
  `export const GENERATED_ANIMAL_FILES = ${JSON.stringify(assetPaths, null, 2)} as const`,
  '',
].join('\n')
await fs.writeFile(manifestPath, manifest)
console.log(`Baked ${entries.length} animals at ${WIDTH}×${HEIGHT} into public/animals and updated src/animals.generated.ts`)
