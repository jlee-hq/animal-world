import type { CutRegion, PartSpec, PartRegion } from './animalSpecs'

export type PixelBounds = [number, number, number, number]
export type DerivedLayers = {
  alpha: Uint8ClampedArray
  fixed: Uint8ClampedArray
  shade: Uint8ClampedArray
  light: Uint8ClampedArray
  masks: Record<string, Uint8ClampedArray>
  bboxes: Record<string, PixelBounds>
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
      } else if (!contains(x + 0.5, y + 0.5, polygon!)) continue
      const i = y * width + x
      const p = i * 4
      mask[p + 3] = alpha[p + 3]
      if ((cutRegion && bodySideDistance < 0)
        || (part.overlap && y < part.pivot.y && y >= part.pivot.y - part.overlap)) overlap[i] = 1
    }
  }
  return { mask, overlap }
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

export function deriveLayers(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  spec: { parts: PartSpec[] },
): DerivedLayers {
  const length = width * height
  const source = new Uint8ClampedArray(rgba)
  const alpha = new Uint8ClampedArray(source.length)
  for (let i = 0; i < length; i += 1) {
    const p = i * 4
    const a = source[p + 3] < 8 ? 0 : source[p + 3]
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
  const farLegPixels = new Uint8Array(length)
  const farLegShade = new Uint8Array(length)
  const farParts = spec.parts.filter((part) => part.motion === 'leg' && part.id.startsWith('legFar'))
  for (const part of farParts) {
    const mask = partMasks[part.id]
    for (let y = Math.ceil(part.pivot.y); y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const i = y * width + x
        if (mask[i * 4 + 3]) farLegPixels[i] = 1
      }
    }
  }
  const farLegHistogram = new Uint32Array(256)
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
    if (l < 56 || (l > 235 && sat < 0.08)) fixedCore[i] = 1
    else if (l > 191 && sat < 0.35) {
      detail[i] = 1
      detailHistogram[l] += 1
    } else {
      histogram[l] += 1
      if (farLegPixels[i]) farLegHistogram[l] += 1
    }
  }
  const detailRef = median(detailHistogram, 220)
  const ref = median(histogram, 112)
  const farLegRef = median(farLegHistogram, ref)
  const farLegMinimum = Math.max(0, Math.floor(farLegRef * 0.82))
  const farLegMaximum = Math.min(255, Math.ceil(farLegRef * 1.18))
  const queue = new Int32Array(length)
  const visited = new Uint8Array(length)
  for (const part of farParts) {
    const mask = partMasks[part.id]
    const minY = Math.max(0, Math.floor(part.pivot.y - 160))
    visited.fill(0)
    let head = 0
    let tail = 0
    for (let y = Math.ceil(part.pivot.y); y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const i = y * width + x
        if (!farLegPixels[i] || !mask[i * 4 + 3] || fixedCore[i]
          || luminance[i] < farLegMinimum || luminance[i] > farLegMaximum) continue
        visited[i] = 1
        queue[tail++] = i
      }
    }
    while (head < tail) {
      const i = queue[head++]
      const x = i % width
      const y = Math.floor(i / width)
      for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
        if (!dx && !dy) continue
        const nx = x + dx
        const ny = y + dy
        if (nx < 0 || nx >= width || ny < minY || ny >= height) continue
        const next = ny * width + nx
        if (visited[next] || source[next * 4 + 3] < 8 || fixedCore[next]
          || luminance[next] < farLegMinimum || luminance[next] > farLegMaximum) continue
        visited[next] = 1
        queue[tail++] = next
      }
    }
    for (let i = 0; i < tail; i += 1) farLegShade[queue[i]] = 1
  }

  const fixed = new Uint8ClampedArray(source.length)
  const shade = new Uint8ClampedArray(source.length)
  const light = new Uint8ClampedArray(source.length)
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
      const pixelRef = detail[i] ? detailRef : farLegShade[i] ? farLegRef : ref
      const ratio = Math.min(1, luminance[i] / Math.max(1, pixelRef))
      target[p] = target[p + 1] = target[p + 2] = Math.round(ratio * 255)
      target[p + 3] = a
      const highlight = detail[i] ? 0 : Math.max(0, (luminance[i] - ref) / Math.max(1, 255 - ref))
      light[p] = light[p + 1] = light[p + 2] = Math.round(highlight * 255)
      light[p + 3] = a
    }
  }

  const masks: Record<string, Uint8ClampedArray> = {}
  const bboxes: Record<string, PixelBounds> = {}
  for (const [id, mask] of Object.entries(partMasks)) {
    masks[id] = mask
    bboxes[id] = findBounds(mask, width, height)
  }
  return { alpha, fixed, shade, light, masks, bboxes }
}
