import type { AnimalSpec, CutRegion, PartSpec, PartRegion } from './animalSpecs'

export type PixelBounds = [number, number, number, number]
export type DerivedLayers = {
  alpha: Uint8ClampedArray
  fixed: Uint8ClampedArray
  shade: Uint8ClampedArray
  masks: Record<string, Uint8ClampedArray>
  bboxes: Record<string, PixelBounds>
}

const SHADE_T0 = 0.70
const SHADE_T1 = 0.82

function softenedShadeRatio(ratio: number) {
  if (ratio <= SHADE_T0) return ratio
  if (ratio >= SHADE_T1) return 1
  return SHADE_T0 + ((ratio - SHADE_T0) / (SHADE_T1 - SHADE_T0)) * (1 - SHADE_T0)
}

type FlatArea = {
  partMask?: Uint8ClampedArray
  regionMask?: Uint8Array
  allowMaskEscape: boolean
  seedY: number
  minY: number
  minimum: number
  maximum: number
}

function contains(x: number, y: number, polygon: [number, number][]) {
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const [xi, yi] = polygon[i]
    const [xj, yj] = polygon[j]
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

function distanceToPolygon(x: number, y: number, polygon: [number, number][]) {
  let distance = Number.POSITIVE_INFINITY
  for (let i = 0; i < polygon.length; i += 1) {
    const [x1, y1] = polygon[i]
    const [x2, y2] = polygon[(i + 1) % polygon.length]
    const dx = x2 - x1
    const dy = y2 - y1
    const lengthSquared = dx * dx + dy * dy
    const t = lengthSquared === 0
      ? 0
      : Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / lengthSquared))
    distance = Math.min(distance, Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy)))
  }
  return distance
}

function isCutRegion(region: PartRegion): region is CutRegion {
  return !Array.isArray(region)
}

function makePartMask(
  alpha: Uint8ClampedArray,
  width: number,
  height: number,
  part: PartSpec,
) {
  const mask = new Uint8ClampedArray(alpha.length)
  const overlap = new Uint8Array(width * height)
  const cutRegion = isCutRegion(part.region) ? part.region : null
  const polygon = cutRegion ? null : part.region as [number, number][]
  const bbox = cutRegion?.bbox
  const minX = Math.max(0, Math.floor(bbox?.[0] ?? (polygon ? Math.min(...polygon.map(([x]) => x)) : 0)))
  const minY = Math.max(0, Math.floor(bbox?.[1] ?? (polygon ? Math.min(...polygon.map(([, y]) => y)) : 0)))
  const maxX = Math.min(width - 1, Math.ceil(bbox?.[2] ?? (polygon ? Math.max(...polygon.map(([x]) => x)) : width - 1)))
  const maxY = Math.min(height - 1, Math.ceil(bbox?.[3] ?? (polygon ? Math.max(...polygon.map(([, y]) => y)) : height - 1)))
  let cutLength = 1
  let cutX = 0
  let cutY = 0
  let cutDx = 0
  let cutDy = 0
  let cutOverlap = 20
  if (cutRegion) {
    [[cutX, cutY], [cutDx, cutDy]] = cutRegion.cut
    cutDx -= cutX
    cutDy -= cutY
    cutLength = Math.hypot(cutDx, cutDy)
    cutOverlap = cutRegion.overlap ?? cutOverlap
  }
  const insideCutClip = (x: number, y: number) => !cutRegion?.clip
    || contains(x + 0.5, y + 0.5, cutRegion.clip)
    || distanceToPolygon(x + 0.5, y + 0.5, cutRegion.clip) <= (cutRegion.clipBleed ?? 3)
  const applyRootOverlap = () => {
    if (!part.rootOverlap) return
    const { x: pivotX, y: pivotY } = part.pivot
    const radiusSquared = part.rootOverlap * part.rootOverlap
    const left = Math.max(minX, Math.floor(pivotX - part.rootOverlap))
    const right = Math.min(maxX, Math.ceil(pivotX + part.rootOverlap))
    const top = Math.max(minY, Math.floor(pivotY - part.rootOverlap))
    const bottom = Math.min(maxY, Math.ceil(pivotY + part.rootOverlap))
    for (let y = top; y <= bottom; y += 1) for (let x = left; x <= right; x += 1) {
      if ((x - pivotX) ** 2 + (y - pivotY) ** 2 > radiusSquared) continue
      const index = y * width + x
      if (mask[index * 4 + 3]) overlap[index] = 1
    }
  }
  if (cutRegion?.seed) {
    const [seedX, seedY] = cutRegion.seed.map(Math.floor)
    const seedIndex = seedY * width + seedX
    const queue = new Int32Array((maxX - minX + 1) * (maxY - minY + 1))
    const visited = new Uint8Array(width * height)
    let head = 0
    let tail = 0
    if (seedX >= minX && seedX <= maxX && seedY >= minY && seedY <= maxY
      && alpha[seedIndex * 4 + 3]) {
      queue[tail++] = seedIndex
      visited[seedIndex] = 1
    }
    while (head < tail) {
      const i = queue[head++]
      const x = i % width
      const y = Math.floor(i / width)
      const p = i * 4
      if (!alpha[p + 3]) continue
      const signedDistance = (((x + 0.5 - cutX) * cutDy - (y + 0.5 - cutY) * cutDx) / cutLength) * cutRegion.side
      if (signedDistance < 0 || !insideCutClip(x, y)) continue
      mask[p + 3] = alpha[p + 3]
      if (part.overlap && y < part.pivot.y && y >= part.pivot.y - part.overlap) overlap[i] = 1
      for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
        if (!dx && !dy) continue
        const nx = x + dx
        const ny = y + dy
        if (nx < minX || nx > maxX || ny < minY || ny > maxY) continue
        const next = ny * width + nx
        if (visited[next]) continue
        visited[next] = 1
        queue[tail++] = next
      }
    }
    for (let y = minY; y <= maxY; y += 1) for (let x = minX; x <= maxX; x += 1) {
      const i = y * width + x
      const p = i * 4
      if (!alpha[p + 3] || mask[p + 3]) continue
      const signedDistance = (((x + 0.5 - cutX) * cutDy - (y + 0.5 - cutY) * cutDx) / cutLength) * cutRegion.side
      if (signedDistance >= 0 || signedDistance < -cutOverlap) continue
      if (!insideCutClip(x, y)) continue
      let touchesPart = false
      for (let dy = -1; dy <= 1 && !touchesPart; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
        if (!dx && !dy) continue
        const nx = x + dx
        const ny = y + dy
        if (nx < minX || nx > maxX || ny < minY || ny > maxY) continue
        if (mask[(ny * width + nx) * 4 + 3]) {
          touchesPart = true
          break
        }
      }
      if (!touchesPart) continue
      mask[p + 3] = alpha[p + 3]
      overlap[i] = 1
    }
    applyRootOverlap()
    return { mask, overlap }
  }
  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      let bodySideDistance = 0
      let clipBleedOverlap = false
      if (cutRegion) {
        const signedDistance = (((x + 0.5 - cutX) * cutDy - (y + 0.5 - cutY) * cutDx) / cutLength) * cutRegion.side
        if (signedDistance < -cutOverlap) continue
        if (cutRegion.clip && !contains(x + 0.5, y + 0.5, cutRegion.clip)) {
          const clipDistance = distanceToPolygon(x + 0.5, y + 0.5, cutRegion.clip)
          const allowedClipDistance = signedDistance < 0 ? cutOverlap : (cutRegion.clipBleed ?? 3)
          if (clipDistance > allowedClipDistance) continue
          clipBleedOverlap = signedDistance >= 0
        }
        bodySideDistance = signedDistance
      } else if (!contains(x + 0.5, y + 0.5, polygon!)) continue
      const i = y * width + x
      const p = i * 4
      mask[p + 3] = alpha[p + 3]
      if ((cutRegion && bodySideDistance < 0) || clipBleedOverlap
        || (part.overlap && y < part.pivot.y && y >= part.pivot.y - part.overlap)) overlap[i] = 1
    }
  }
  applyRootOverlap()
  return { mask, overlap }
}

function makeRegionMask(width: number, height: number, polygon: [number, number][]) {
  const mask = new Uint8Array(width * height)
  const minX = Math.max(0, Math.floor(Math.min(...polygon.map(([x]) => x))))
  const minY = Math.max(0, Math.floor(Math.min(...polygon.map(([, y]) => y))))
  const maxX = Math.min(width - 1, Math.ceil(Math.max(...polygon.map(([x]) => x))))
  const maxY = Math.min(height - 1, Math.ceil(Math.max(...polygon.map(([, y]) => y))))
  for (let y = minY; y <= maxY; y += 1) for (let x = minX; x <= maxX; x += 1) {
    if (contains(x + 0.5, y + 0.5, polygon)) mask[y * width + x] = 1
  }
  return mask
}

function findBounds(mask: Uint8ClampedArray, width: number, height: number): PixelBounds {
  let x0 = width
  let y0 = height
  let x1 = -1
  let y1 = -1
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!mask[(y * width + x) * 4 + 3]) continue
      x0 = Math.min(x0, x)
      y0 = Math.min(y0, y)
      x1 = Math.max(x1, x)
      y1 = Math.max(y1, y)
    }
  }
  return x1 < x0 ? [0, 0, 0, 0] : [x0, y0, x1 - x0 + 1, y1 - y0 + 1]
}

function median(values: Uint32Array, fallback: number) {
  let count = 0
  for (const value of values) count += value
  let seen = 0
  for (let i = 0; i < values.length; i += 1) {
    seen += values[i]
    if (seen >= count / 2) return i
  }
  return fallback
}

function removeSmallFixedCoreComponents(fixedCore: Uint8Array, width: number, height: number) {
  const minimumArea = Math.max(1, Math.round(6 * width * height / (768 * 512)))
  const visited = new Uint8Array(fixedCore.length)
  const queue = new Int32Array(fixedCore.length)
  for (let start = 0; start < fixedCore.length; start += 1) {
    if (!fixedCore[start] || visited[start]) continue
    let head = 0
    let tail = 0
    visited[start] = 1
    queue[tail++] = start
    while (head < tail) {
      const current = queue[head++]
      const x = current % width
      const y = Math.floor(current / width)
      for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
        if (!dx && !dy) continue
        const nx = x + dx
        const ny = y + dy
        if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue
        const next = ny * width + nx
        if (!fixedCore[next] || visited[next]) continue
        visited[next] = 1
        queue[tail++] = next
      }
    }
    if (tail >= minimumArea) continue
    for (let i = 0; i < tail; i += 1) fixedCore[queue[i]] = 0
  }
}

export function deriveLayers(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  spec: Pick<AnimalSpec, 'parts' | 'flatRegions'>,
): DerivedLayers {
  const length = width * height
  const source = new Uint8ClampedArray(rgba)
  const alpha = new Uint8ClampedArray(source.length)
  const preserveAlpha = spec.parts.some((part) => isCutRegion(part.region) && part.region.seed)
  for (let i = 0; i < length; i += 1) {
    const p = i * 4
    const a = preserveAlpha ? source[p + 3] : source[p + 3] < 8 ? 0 : source[p + 3]
    source[p + 3] = a
    alpha[p] = alpha[p + 1] = alpha[p + 2] = 255
    alpha[p + 3] = a
  }

  const partMasks: Record<string, Uint8ClampedArray> = {}
  const overlapMasks: Record<string, Uint8Array> = {}
  for (const part of spec.parts) {
    const masks = makePartMask(alpha, width, height, part)
    partMasks[part.id] = masks.mask
    if (isCutRegion(part.region) || part.overlap) overlapMasks[part.id] = masks.overlap
  }
  const body = new Uint8ClampedArray(alpha.length)
  for (let i = 0; i < length; i += 1) {
    const p = i * 4
    if (!alpha[p + 3]) continue
    let remains = true
    for (const [id, mask] of Object.entries(partMasks)) {
      const overlap = overlapMasks[id]
      if (mask[p + 3] && !overlap?.[i]) {
        remains = false
        break
      }
    }
    if (remains) body.set(alpha.subarray(p, p + 4), p)
  }
  partMasks.body = body

  const histogram = new Uint32Array(256)
  const detailHistogram = new Uint32Array(256)
  const luminance = new Uint8Array(length)
  const fixedCore = new Uint8Array(length)
  const detail = new Uint8Array(length)
  const farParts = spec.parts.filter((part) => part.motion === 'leg' && part.id.startsWith('legFar'))
  const farSeeds = new Uint8Array(length)
  for (const part of farParts) {
    const mask = partMasks[part.id]
    for (let y = Math.ceil(part.pivot.y); y < height; y += 1) for (let x = 0; x < width; x += 1) {
      const i = y * width + x
      if (mask[i * 4 + 3]) farSeeds[i] = 1
    }
  }
  const farHistogram = new Uint32Array(256)
  for (let i = 0; i < length; i += 1) {
    const p = i * 4
    const a = source[p + 3]
    if (!a) continue
    const r = source[p] / 255
    const g = source[p + 1] / 255
    const b = source[p + 2] / 255
    const l = Math.round((0.2126 * r + 0.7152 * g + 0.0722 * b) * 255)
    const max = Math.max(source[p], source[p + 1], source[p + 2])
    const sat = max ? (max - Math.min(source[p], source[p + 1], source[p + 2])) / max : 0
    luminance[i] = l
    if ((l < 56 && max < 150) || (l > 235 && sat < 0.08)) fixedCore[i] = 1
    else if (l > 191 && sat < 0.35) {
      detail[i] = 1
      detailHistogram[l] += 1
    } else {
      histogram[l] += 1
      if (farSeeds[i]) farHistogram[l] += 1
    }
  }
  const detailRef = median(detailHistogram, 220)
  const ref = median(histogram, 112)
  const farRef = median(farHistogram, ref)
  const farMinimum = Math.max(0, Math.floor(farRef * 0.82))
  const farMaximum = Math.min(255, Math.ceil(farRef * 1.18))
  const legacyFarShade = new Uint8Array(length)
  const legacyQueue = new Int32Array(length)
  const legacyVisited = new Uint8Array(length)
  for (const part of farParts) {
    const mask = partMasks[part.id]
    const minY = Math.max(0, Math.floor(part.pivot.y - 160))
    legacyVisited.fill(0)
    let head = 0
    let tail = 0
    for (let y = Math.ceil(part.pivot.y); y < height; y += 1) for (let x = 0; x < width; x += 1) {
      const i = y * width + x
      if (!farSeeds[i] || !mask[i * 4 + 3] || fixedCore[i]
        || luminance[i] < farMinimum || luminance[i] > farMaximum) continue
      legacyVisited[i] = 1
      legacyQueue[tail++] = i
    }
    while (head < tail) {
      const i = legacyQueue[head++]
      const x = i % width
      const y = Math.floor(i / width)
      for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
        if (!dx && !dy) continue
        const nx = x + dx
        const ny = y + dy
        if (nx < 0 || nx >= width || ny < minY || ny >= height) continue
        const next = ny * width + nx
        if (legacyVisited[next] || source[next * 4 + 3] < 8 || fixedCore[next]
          || luminance[next] < farMinimum || luminance[next] > farMaximum) continue
        legacyVisited[next] = 1
        legacyQueue[tail++] = next
      }
    }
    for (let i = 0; i < tail; i += 1) legacyFarShade[legacyQueue[i]] = 1
  }

  const flatAreas: FlatArea[] = []
  const addFlatArea = (
    partMask: Uint8ClampedArray | undefined,
    regionMask: Uint8Array | undefined,
    allowMaskEscape: boolean,
    seedY: number,
    minY: number,
  ) => {
    const areaHistogram = new Uint32Array(256)
    for (let y = seedY; y < height; y += 1) for (let x = 0; x < width; x += 1) {
      const i = y * width + x
      if ((partMask && !partMask[i * 4 + 3]) || (regionMask && !regionMask[i])
        || source[i * 4 + 3] < 8 || fixedCore[i] || detail[i]) continue
      areaHistogram[luminance[i]] += 1
    }
    const reference = median(areaHistogram, ref)
    flatAreas.push({
      partMask,
      regionMask,
      allowMaskEscape,
      seedY,
      minY,
      minimum: Math.max(0, Math.floor(reference * 0.82)),
      maximum: Math.min(255, Math.ceil(reference * 1.18)),
    })
  }
  for (const part of spec.parts) {
    if (part.motion !== 'leg') continue
    addFlatArea(
      partMasks[part.id],
      undefined,
      part.id.startsWith('legFar'),
      Math.ceil(part.pivot.y),
      Math.max(0, Math.floor(part.pivot.y - 160)),
    )
  }
  for (const region of spec.flatRegions ?? []) {
    addFlatArea(undefined, makeRegionMask(width, height, region), false, 0, 0)
  }

  removeSmallFixedCoreComponents(fixedCore, width, height)

  const claimedMask = new Uint8Array(length)
  const flatAreaMask = new Uint8Array(length)
  const queue = new Int32Array(length)
  for (const area of flatAreas) {
    if (area.regionMask) {
      for (let i = 0; i < length; i += 1) {
        if (!area.regionMask[i] || claimedMask[i] || fixedCore[i] || source[i * 4 + 3] < 8) continue
        claimedMask[i] = 1
        flatAreaMask[i] = 1
      }
      continue
    }
    let head = 0
    let tail = 0
    for (let y = area.seedY; y < height; y += 1) for (let x = 0; x < width; x += 1) {
      const i = y * width + x
      if ((area.partMask && !area.partMask[i * 4 + 3])
        || (area.regionMask && !area.regionMask[i]) || claimedMask[i] || fixedCore[i]
        || source[i * 4 + 3] < 8 || luminance[i] < area.minimum || luminance[i] > area.maximum) continue
      claimedMask[i] = 1
      flatAreaMask[i] = 1
      queue[tail++] = i
    }
    while (head < tail) {
      const i = queue[head++]
      const x = i % width
      const y = Math.floor(i / width)
      for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
        if (!dx && !dy) continue
        const nx = x + dx
        const ny = y + dy
        if (nx < 0 || nx >= width || ny < area.minY || ny >= height) continue
        const next = ny * width + nx
        if (claimedMask[next] || (area.regionMask && !area.regionMask[next])
          || (area.partMask && !area.allowMaskEscape && !area.partMask[next * 4 + 3])
          || source[next * 4 + 3] < 8 || fixedCore[next]
          || luminance[next] < area.minimum || luminance[next] > area.maximum) continue
        claimedMask[next] = 1
        if (area.regionMask || area.partMask![next * 4 + 3]) flatAreaMask[next] = 1
        queue[tail++] = next
      }
    }
  }

  const fixed = new Uint8ClampedArray(source.length)
  const shade = new Uint8ClampedArray(source.length)
  const fixedPixelMask = new Uint8Array(length)
  const ringMask = new Uint8Array(length)
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    const i = y * width + x
    const p = i * 4
    const a = source[p + 3]
    if (!a) continue
    let fixedPixel = fixedCore[i]
    if (!fixedPixel) {
      for (let dy = -1; dy <= 1 && !fixedPixel; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
        const nx = x + dx
        const ny = y + dy
        if (nx >= 0 && nx < width && ny >= 0 && ny < height && fixedCore[ny * width + nx]) fixedPixel = 1
      }
    }
    fixedPixelMask[i] = fixedPixel
    if (fixedPixel && !fixedCore[i]) ringMask[i] = 1
    const target = fixedPixel ? fixed : shade
    if (fixedCore[i]) {
      target[p] = source[p]
      target[p + 1] = source[p + 1]
      target[p + 2] = source[p + 2]
      target[p + 3] = a
    } else if (fixedPixel) {
      target[p] = target[p + 1] = target[p + 2] = luminance[i]
      target[p + 3] = a
    } else {
      const pixelRef = detail[i] ? detailRef : legacyFarShade[i] ? farRef : ref
      const ratio = Math.min(1, luminance[i] / Math.max(1, pixelRef))
      const shadeValue = flatAreaMask[i] ? 255 : Math.round(softenedShadeRatio(ratio) * 255)
      target[p] = target[p + 1] = target[p + 2] = shadeValue
      target[p + 3] = a
    }
  }

  for (let i = 0; i < length; i += 1) {
    if (!ringMask[i]) continue
    const x = i % width
    const y = Math.floor(i / width)
    let nearest = -1
    let nearestDistance = Infinity
    for (let radius = 1; radius <= 3 && nearest < 0; radius += 1) {
      for (let dy = -radius; dy <= radius; dy += 1) for (let dx = -radius; dx <= radius; dx += 1) {
        const nx = x + dx
        const ny = y + dy
        if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue
        const next = ny * width + nx
        const distance = dx * dx + dy * dy
        if (distance > radius * radius || fixedPixelMask[next] || source[next * 4 + 3] < 8 || distance >= nearestDistance) continue
        nearest = next
        nearestDistance = distance
      }
    }
    if (nearest < 0) continue
    const p = i * 4
    const neighbor = nearest * 4
    shade[p] = shade[p + 1] = shade[p + 2] = shade[neighbor]
    shade[p + 3] = source[p + 3]
  }

  const masks: Record<string, Uint8ClampedArray> = {}
  const bboxes: Record<string, PixelBounds> = {}
  for (const [id, mask] of Object.entries(partMasks)) {
    masks[id] = mask
    bboxes[id] = findBounds(mask, width, height)
  }
  return { alpha, fixed, shade, masks, bboxes }
}
