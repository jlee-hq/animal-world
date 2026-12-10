import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { ANIMAL_SPECS, type AnimalId, type AnimalSpec, type BendSpec, type IdleMotion, type PartSpec } from '../src/animalSpecs.ts'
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
  motion?: 'leg' | 'wing' | 'idle'
  phase?: number
  idle?: IdleMotion
  bend?: BendSpec & {
    cut: [[number, number], [number, number]]
    side: 1 | -1
    overlap: number
  }
  layer: 'behind' | 'body' | 'front'
}

type GeneratedAnimal = {
  width: number
  height: number
  original: string
  fixed: string
  fixedHd: string
  shade: string
  roarOriginal?: string
  roarFixed?: string
  roarShade?: string
  thumb: string
  teal?: string
  parts: GeneratedPart[]
  files: string[]
}

function closeMask(mask: Uint8Array, width: number, height: number, radius: number) {
  const dilated = new Uint8Array(mask.length)
  const closed = new Uint8Array(mask.length)
  for (let y = radius; y < height - radius; y++) for (let x = radius; x < width - radius; x++) {
    const i = y * width + x
    for (let dy = -radius; dy <= radius && !dilated[i]; dy++) for (let dx = -radius; dx <= radius; dx++) {
      if (mask[(y + dy) * width + x + dx]) { dilated[i] = 1; break }
    }
  }
  for (let y = radius; y < height - radius; y++) for (let x = radius; x < width - radius; x++) {
    const i = y * width + x
    let full = true
    for (let dy = -radius; dy <= radius && full; dy++) for (let dx = -radius; dx <= radius; dx++) {
      if (!dilated[(y + dy) * width + x + dx]) { full = false; break }
    }
    if (full) closed[i] = 1
  }
  return closed
}

function makeHeadRegion(closed: Uint8ClampedArray, roar: Uint8ClampedArray) {
  const x0 = 480, y0 = 35, x1 = WIDTH, y1 = 285
  const mask = new Uint8Array(WIDTH * HEIGHT)
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = (y * WIDTH + x) * 4
    const a = closed[i + 3] / 255, b = roar[i + 3] / 255
    if (Math.max(
      Math.abs(closed[i] * a - roar[i] * b),
      Math.abs(closed[i + 1] * a - roar[i + 1] * b),
      Math.abs(closed[i + 2] * a - roar[i + 2] * b),
      Math.abs(closed[i + 3] - roar[i + 3]),
    ) > 24) mask[y * WIDTH + x] = 1
  }
  const closedMask = closeMask(mask, WIDTH, HEIGHT, 2)
  const result = new Uint8Array(mask.length)
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = y * WIDTH + x
    if (!closedMask[i]) continue
    for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) {
      const px = x + dx, py = y + dy
      if (px >= x0 && px < x1 && py >= y0 && py < y1) result[py * WIDTH + px] = 1
    }
  }
  const outside = new Uint8Array(result.length)
  const queue: number[] = []
  for (let x = x0; x < x1; x++) for (const y of [y0, y1 - 1]) {
    const i = y * WIDTH + x
    if (!result[i] && !outside[i]) { outside[i] = 1; queue.push(i) }
  }
  for (let y = y0; y < y1; y++) for (const x of [x0, x1 - 1]) {
    const i = y * WIDTH + x
    if (!result[i] && !outside[i]) { outside[i] = 1; queue.push(i) }
  }
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const i = queue[cursor], x = i % WIDTH, y = Math.floor(i / WIDTH)
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      if (nx < x0 || nx >= x1 || ny < y0 || ny >= y1) continue
      const next = ny * WIDTH + nx
      if (!result[next] && !outside[next]) { outside[next] = 1; queue.push(next) }
    }
  }
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = y * WIDTH + x
    if (!outside[i]) result[i] = 1
  }
  const diffAt = (i: number) => {
    const p = i * 4, a = closed[p + 3] / 255, b = roar[p + 3] / 255
    return Math.max(Math.abs(closed[p] * a - roar[p] * b), Math.abs(closed[p + 1] * a - roar[p + 1] * b),
      Math.abs(closed[p + 2] * a - roar[p + 2] * b), Math.abs(closed[p + 3] - roar[p + 3]))
  }
  let expanded = 0
  for (let pass = 0; pass < 80; pass++) {
    const additions = new Set<number>()
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = y * WIDTH + x
      if (!result[i] || result[i - 1] && result[i + 1] && result[i - WIDTH] && result[i + WIDTH] || diffAt(i) <= 40) continue
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        if (nx >= x0 && nx < x1 && ny >= y0 && ny < y1 && !result[ny * WIDTH + nx]) additions.add(ny * WIDTH + nx)
      }
    }
    if (!additions.size) break
    for (const i of additions) result[i] = 1
    expanded += additions.size
  }
  return { region: result, expanded }
}

function boundaryDiff(region: Uint8Array, a: Uint8ClampedArray, b: Uint8ClampedArray) {
  let maximum = 0, total = 0, visibleMaximum = 0, visibleTotal = 0, count = 0, maxX = 0, maxY = 0, above40 = 0
  let highX0 = WIDTH, highY0 = HEIGHT, highX1 = 0, highY1 = 0
  const highPoints: Array<[number, number, number]> = []
  for (let y = 1; y < HEIGHT - 1; y++) for (let x = 1; x < WIDTH - 1; x++) {
    const i = y * WIDTH + x
    if (!region[i] || region[i - 1] && region[i + 1] && region[i - WIDTH] && region[i + WIDTH]) continue
    const p = i * 4
    const aa = a[p + 3] / 255, ba = b[p + 3] / 255
    const diff = Math.max(
      Math.abs(a[p] - b[p]),
      Math.abs(a[p + 1] - b[p + 1]),
      Math.abs(a[p + 2] - b[p + 2]),
      Math.abs(a[p + 3] - b[p + 3]),
    )
    const visibleDiff = Math.max(
      Math.abs(a[p] * aa - b[p] * ba),
      Math.abs(a[p + 1] * aa - b[p + 1] * ba),
      Math.abs(a[p + 2] * aa - b[p + 2] * ba),
      Math.abs(a[p + 3] - b[p + 3]),
    )
    if (diff > maximum) { maximum = diff; maxX = x; maxY = y }
    if (diff > 40) {
      above40 += 1
      highX0 = Math.min(highX0, x); highY0 = Math.min(highY0, y)
      highX1 = Math.max(highX1, x); highY1 = Math.max(highY1, y)
      highPoints.push([x, y, diff])
    }
    total += diff; count += 1
    visibleMaximum = Math.max(visibleMaximum, visibleDiff)
    visibleTotal += visibleDiff
  }
  return { maximum, mean: count ? total / count : 0, visibleMaximum, visibleMean: count ? visibleTotal / count : 0, count, maxX, maxY, above40, highBounds: above40 ? [highX0, highY0, highX1, highY1] : null, highPoints }
}

function headMask(source: Uint8ClampedArray, region: Uint8Array) {
  const mask = new Uint8ClampedArray(source.length)
  for (let i = 0; i < region.length; i++) if (region[i] && source[i * 4 + 3]) {
    mask[i * 4 + 3] = source[i * 4 + 3]
  }
  return mask
}

function maskBounds(mask: Uint8ClampedArray, width: number, height: number): PixelBounds {
  let x0 = width, y0 = height, x1 = 0, y1 = 0
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (mask[(y * width + x) * 4 + 3]) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y)
  }
  return [x0, y0, x1 - x0 + 1, y1 - y0 + 1]
}

function scalePart(part: PartSpec): PartSpec {
  const point = ([x, y]: [number, number]): [number, number] => [x * 0.5, y * 0.5]
  const region = Array.isArray(part.region)
    ? part.region.map(point)
    : {
        ...part.region,
        cut: part.region.cut.map(point) as [[number, number], [number, number]],
        bbox: part.region.bbox?.map((value) => value * 0.5) as [number, number, number, number] | undefined,
        overlap: part.region.overlap === undefined ? undefined : part.region.overlap * 0.5,
        seed: part.region.seed
          ? [part.region.seed[0] * 0.5, part.region.seed[1] * 0.5]
          : undefined,
        clip: part.region.clip?.map(point),
        clipBleed: part.region.clip ? (part.region.clipBleed ?? 3) * 0.5 : undefined,
      }
  const bend = part.bend ? { ...part.bend, width: part.bend.width * 0.5 } : undefined
  return {
    ...part,
    region,
    bend,
    rootOverlap: part.rootOverlap === undefined ? undefined : part.rootOverlap * 0.5,
    pivot: { x: part.pivot.x * 0.5, y: part.pivot.y * 0.5 },
    overlap: part.overlap === undefined ? undefined : part.overlap * 0.5,
  }
}

function scaleFlatRegion(region: [number, number][]) {
  return region.map(([x, y]): [number, number] => [x * 0.5, y * 0.5])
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
  if (spec.id === 'trex') await fs.rm(path.join(targetDirectory, 'mask-jaw.webp'), { force: true })
  const { data, info } = await sharp(source)
    .resize(WIDTH, HEIGHT)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  if (info.width !== WIDTH || info.height !== HEIGHT || info.channels !== 4) {
    throw new Error(`Unexpected resized image shape for ${spec.id}: ${info.width}x${info.height}x${info.channels}`)
  }
  const rgba = new Uint8ClampedArray(data.buffer, data.byteOffset, data.byteLength)
  const layers = deriveLayers(rgba, WIDTH, HEIGHT, {
    parts: spec.parts.map(scalePart),
    flatRegions: spec.flatRegions?.map(scaleFlatRegion),
  })
  const { data: sourceHd, info: hdInfo } = await sharp(source)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  if (hdInfo.width !== spec.width || hdInfo.height !== spec.height || hdInfo.channels !== 4) {
    throw new Error(`Unexpected source image shape for ${spec.id}: ${hdInfo.width}x${hdInfo.height}x${hdInfo.channels}`)
  }
  const hdLayers = deriveLayers(new Uint8ClampedArray(sourceHd.buffer, sourceHd.byteOffset, sourceHd.byteLength), hdInfo.width, hdInfo.height, spec)
  const normalizedOriginal = new Uint8ClampedArray(rgba)
  const preservesSourceAlpha = spec.parts.some((part) => !Array.isArray(part.region) && part.region.seed)
  if (!preservesSourceAlpha) for (let i = 3; i < normalizedOriginal.length; i += 4) {
    if (normalizedOriginal[i] < 8) normalizedOriginal[i] = 0
  }
  const normalizedOriginalHd = new Uint8ClampedArray(sourceHd)
  if (!preservesSourceAlpha) for (let i = 3; i < normalizedOriginalHd.length; i += 4) {
    if (normalizedOriginalHd[i] < 8) normalizedOriginalHd[i] = 0
  }
  let headBounds: PixelBounds | null = null
  let headRoarBounds: PixelBounds | null = null
  let roarLayers: ReturnType<typeof deriveLayers> | null = null
  let roarOriginal: Uint8ClampedArray | null = null
  if (spec.id === 'trex') {
    const roarPath = path.join(sourceDirectory, 'trex-roar.png')
    const { data: roarData } = await sharp(roarPath).resize(WIDTH, HEIGHT).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    roarOriginal = new Uint8ClampedArray(roarData.buffer, roarData.byteOffset, roarData.byteLength)
    const headRegion = makeHeadRegion(normalizedOriginal, roarOriginal)
    const region = headRegion.region
    console.log(`T. rex head seam: ${JSON.stringify({ ...boundaryDiff(region, normalizedOriginal, roarOriginal), expandedPixels: headRegion.expanded })}`)
    const closedHeadMask = headMask(normalizedOriginal, region)
    const openHeadMask = headMask(roarOriginal, region)
    headBounds = maskBounds(closedHeadMask, WIDTH, HEIGHT)
    headRoarBounds = maskBounds(openHeadMask, WIDTH, HEIGHT)
    layers.masks.body = new Uint8ClampedArray(layers.masks.body)
    for (let i = 0; i < region.length; i++) if (region[i]) {
      layers.masks.body[i * 4 + 3] = 0
    }
    layers.masks.head = closedHeadMask
    layers.masks.headRoar = openHeadMask
    layers.bboxes.body = maskBounds(layers.masks.body, WIDTH, HEIGHT)
    layers.bboxes.head = headBounds
    layers.bboxes.headRoar = headRoarBounds
    roarLayers = deriveLayers(roarOriginal, WIDTH, HEIGHT, {
      parts: spec.parts.map(scalePart),
      flatRegions: spec.flatRegions?.map(scaleFlatRegion),
    })
    for (let i = 0; i < region.length; i++) {
      const p = i * 4
      if (!region[i] || !roarOriginal[p + 3]) continue
      const [r, g, b] = roarOriginal.subarray(p, p + 3)
      if (r > 90 && r > g * 1.35 && r > b * 1.25 && g < 150) {
        for (let c = 0; c < 3; c++) roarLayers.fixed[p + c] = roarOriginal[p + c]
        roarLayers.fixed[p + 3] = 255
      }
    }
  }

  const files = ['original.webp', 'original-hd.webp', 'fixed.webp', 'fixed-hd.webp', 'shade.webp', 'shade-hd.webp', 'thumb.webp']
  await Promise.all([
    writeRgba(path.join(targetDirectory, 'original.webp'), normalizedOriginal, WIDTH, HEIGHT),
    writeRgba(path.join(targetDirectory, 'original-hd.webp'), normalizedOriginalHd, hdInfo.width, hdInfo.height, false, 90),
    writeRgba(path.join(targetDirectory, 'fixed.webp'), layers.fixed, WIDTH, HEIGHT, true),
    writeRgba(path.join(targetDirectory, 'fixed-hd.webp'), hdLayers.fixed, hdInfo.width, hdInfo.height, true),
    writeRgba(path.join(targetDirectory, 'shade-hd.webp'), hdLayers.shade, hdInfo.width, hdInfo.height, false, 90),
    writeRgba(path.join(targetDirectory, 'shade.webp'), layers.shade, WIDTH, HEIGHT),
    sharp(source).resize({ width: 320 }).webp({ quality: 82, alphaQuality: 100 }).toFile(path.join(targetDirectory, 'thumb.webp')),
  ])
  if (roarLayers && roarOriginal) {
    await Promise.all([
      writeRgba(path.join(targetDirectory, 'roar-original.webp'), roarOriginal, WIDTH, HEIGHT),
      writeRgba(path.join(targetDirectory, 'roar-fixed.webp'), roarLayers.fixed, WIDTH, HEIGHT, true),
      writeRgba(path.join(targetDirectory, 'roar-shade.webp'), roarLayers.shade, WIDTH, HEIGHT),
    ])
    files.push('roar-original.webp', 'roar-fixed.webp', 'roar-shade.webp')
  }

  if (spec.id === 'pteranodon') {
    await writeRgba(path.join(targetDirectory, 'teal.webp'), tintLayers(layers.alpha, layers, '#5fb3b3'), WIDTH, HEIGHT)
    files.push('teal.webp')
  }

  const parts: GeneratedPart[] = []
  const includeHighDetailMasks = ['shark', 'whale', 'octopus', 'jellyfish'].includes(spec.id)
  const bakedParts = spec.id === 'whale' ? [] : partOrder({ ...spec, parts: spec.parts.map(scalePart) })
  for (const part of bakedParts) {
    const file = `mask-${part.id}.webp`
    const bounds = layers.bboxes[part.id]
    if (!bounds) throw new Error(`Missing baked bounds for ${spec.id}/${part.id}`)
    const [,, maskWidth, maskHeight] = bounds
    if (!maskWidth || !maskHeight) throw new Error(`Empty baked part mask for ${spec.id}/${part.id}`)
    await writeRgba(
      path.join(targetDirectory, file),
      cropRgba(layers.masks[part.id], bounds, WIDTH),
      maskWidth,
      maskHeight,
      true,
    )
    files.push(file)
    let hdFile: string | undefined
    let hdBbox: PixelBounds | undefined
    if (includeHighDetailMasks) {
      const boundsHd = hdLayers.bboxes[part.id]
      if (!boundsHd) throw new Error(`Missing HD baked bounds for ${spec.id}/${part.id}`)
      hdFile = `mask-${part.id}-hd.webp`
      await writeRgba(
        path.join(targetDirectory, hdFile),
        cropRgba(hdLayers.masks[part.id], boundsHd, hdInfo.width),
        boundsHd[2],
        boundsHd[3],
        true,
      )
      files.push(hdFile)
      hdBbox = [
        boundsHd[0] * WIDTH / hdInfo.width,
        boundsHd[1] * HEIGHT / hdInfo.height,
        boundsHd[2] * WIDTH / hdInfo.width,
        boundsHd[3] * HEIGHT / hdInfo.height,
      ]
    }
    parts.push({
      id: part.id,
      file,
      bbox: bounds,
      ...(hdFile && hdBbox ? { hdFile, hdBbox } : {}),
      ...(part.id === 'body' ? {} : {
        pivot: part.pivot,
        motion: part.motion,
        phase: part.phase,
        ...(part.motionAmplitude === undefined ? {} : { motionAmplitude: part.motionAmplitude }),
        ...(part.motionRate === undefined ? {} : { motionRate: part.motionRate }),
        ...(part.idle ? { idle: part.idle } : {}),
        ...(part.bend && !Array.isArray(part.region) ? {
          bend: {
            ...part.bend,
            cut: part.region.cut,
            side: part.region.side,
            overlap: part.region.overlap ?? 20,
          },
        } : {}),
      }),
      layer: part.layer,
    })
  }
  if (headBounds && headRoarBounds) {
    for (const [id, bounds] of [['head', headBounds], ['headRoar', headRoarBounds]] as const) {
      const file = `mask-${id}.webp`
      await writeRgba(path.join(targetDirectory, file), cropRgba(layers.masks[id], bounds, WIDTH), bounds[2], bounds[3], true)
      files.push(file)
      parts.push({ id, file, bbox: bounds, layer: 'front' })
    }
  }

  if (spec.id === 'octopus') {
    const unusedTentacleMasks = (await fs.readdir(targetDirectory))
      .filter((file) => /^mask-tentacle(?:Left|Right)\d(?:-hd)?\.webp$/.test(file))
      .filter((file) => !files.includes(file))
    await Promise.all(unusedTentacleMasks.map((file) => fs.rm(path.join(targetDirectory, file), { force: true })))
  }
  if (spec.id === 'whale') {
    const unusedMasks = (await fs.readdir(targetDirectory))
      .filter((file) => /^mask-.*\.webp$/.test(file))
      .filter((file) => !files.includes(file))
    await Promise.all(unusedMasks.map((file) => fs.rm(path.join(targetDirectory, file), { force: true })))
  }

  return [spec.id, {
    width: WIDTH,
    height: HEIGHT,
    original: 'original.webp',
    originalHd: 'original-hd.webp',
    fixed: 'fixed.webp',
    fixedHd: 'fixed-hd.webp',
    shade: 'shade.webp',
    shadeHd: 'shade-hd.webp',
    ...(roarLayers ? { roarOriginal: 'roar-original.webp', roarFixed: 'roar-fixed.webp', roarShade: 'roar-shade.webp' } : {}),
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
