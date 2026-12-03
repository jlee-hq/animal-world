import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { composeDerived, getAnimal, loadAnimal, loadRoarLayers, splitAnimal, type DerivedAnimal, type HdColorLayers, type RasterAnimal, type RasterPartImage } from './animals'

type Point = { x: number; y: number }
type Stroke = { color: string; points: Point[] }
type ScaledLayerCache = {
  derived: DerivedAnimal
  width: number
  height: number
  original: HTMLCanvasElement
  shade: HTMLCanvasElement
  light: HTMLCanvasElement
  outline: HTMLCanvasElement
  originalSource: CanvasImageSource | null
  shadeSource: CanvasImageSource | null
  lightSource: CanvasImageSource | null
  outlineSource: CanvasImageSource | null
}
const WIDTH = 600
const HEIGHT = 400

function drawScaledLayer(image: CanvasImageSource, target: HTMLCanvasElement, width: number, height: number) {
  if (target.width !== width) target.width = width
  if (target.height !== height) target.height = height
  const context = target.getContext('2d')
  if (!context) return false
  context.setTransform(1, 0, 0, 1, 0, 0)
  context.globalCompositeOperation = 'source-over'
  context.globalAlpha = 1
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = 'high'
  context.clearRect(0, 0, width, height)
  context.drawImage(image, 0, 0, width, height)
  return true
}

function drawStrokes(context: CanvasRenderingContext2D, items: Stroke[]) {
  context.lineCap = 'round'
  context.lineJoin = 'round'
  context.lineWidth = 18
  for (const stroke of items) {
    context.strokeStyle = stroke.color
    context.beginPath()
    stroke.points.forEach((point, index) => {
      if (index === 0) context.moveTo(point.x, point.y)
      else context.lineTo(point.x, point.y)
    })
    if (stroke.points.length === 1) context.lineTo(stroke.points[0].x + 0.01, stroke.points[0].y + 0.01)
    context.stroke()
  }
}

// oxlint-disable-next-line react/only-export-components
export async function createReleaseParts(
  items: Stroke[],
  species: RasterAnimal = getAnimal('triceratops'),
  loaded?: DerivedAnimal,
): Promise<RasterPartImage[]> {
  const derived = loaded ?? await loadAnimal(species)
  const paint = document.createElement('canvas')
  paint.width = derived.width
  paint.height = derived.height
  const paintContext = paint.getContext('2d')
  if (!paintContext) throw new Error('Canvas 2D context is unavailable')
  paintContext.scale(derived.width / WIDTH, derived.height / HEIGHT)
  drawStrokes(paintContext, items)
  try {
    const parts = await splitAnimal(composeDerived(derived, paint, undefined, species), derived)
    if (species.id === 'trex') {
      const roar = await loadRoarLayers(species)
      const roarDerived = { ...derived, ...roar }
      try {
        const roarParts = await splitAnimal(composeDerived(roarDerived, paint, undefined, species), derived)
        const openHead = roarParts.find((part) => part.id === 'headRoar')
        const headRoar = parts.find((part) => part.id === 'headRoar')
        if (headRoar && openHead) headRoar.image = openHead.image
        for (const part of roarParts) if (part !== openHead) URL.revokeObjectURL(part.image)
      } finally {
        for (const image of Object.values(roar)) image.src = ''
      }
    }
    return parts
  } finally {
    if (!loaded) derived.dispose()
  }
}

export function ColoringCanvas({
  color,
  animal,
  derived,
  onRelease,
}: {
  color: string
  animal: RasterAnimal
  derived: DerivedAnimal
  onRelease: (animalId: RasterAnimal['id'], parts: RasterPartImage[]) => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const paintCanvasRef = useRef<HTMLCanvasElement>(null)
  const previewCanvasRef = useRef<HTMLCanvasElement>(null)
  const scaledLayersRef = useRef<ScaledLayerCache | null>(null)
  const activePointer = useRef<number | null>(null)
  const frameRef = useRef(0)
  const [strokes, setStrokes] = useState<Stroke[]>([])
  const [loadedHd, setLoadedHd] = useState<{ derived: DerivedAnimal; layers: HdColorLayers } | null>(null)
  const hdLayers = loadedHd?.derived === derived ? loadedHd.layers : null
  const fixedHd = hdLayers?.fixed ?? null

  useEffect(() => {
    let active = true
    void derived.loadHd().then((layers) => {
      if (active) setLoadedHd({ derived, layers })
    }).catch(() => {})
    return () => {
      active = false
    }
  }, [derived])

  const render = useCallback((items: Stroke[]) => {
    const target = canvasRef.current
    if (!target) return
    const bounds = target.getBoundingClientRect()
    const ratio = window.devicePixelRatio || 1
    const width = Math.max(1, Math.round(bounds.width * ratio))
    const height = Math.max(1, Math.round(bounds.height * ratio))
    if (target.width !== width || target.height !== height) {
      target.width = width
      target.height = height
    }
    const preview = previewCanvasRef.current ?? document.createElement('canvas')
    previewCanvasRef.current = preview
    if (preview.width !== width || preview.height !== height) {
      preview.width = width
      preview.height = height
    }
    const previewContext = preview.getContext('2d')
    if (!previewContext) return
    previewContext.setTransform(width / WIDTH, 0, 0, height / HEIGHT, 0, 0)
    previewContext.globalCompositeOperation = 'source-over'
    previewContext.globalAlpha = 1
    previewContext.clearRect(0, 0, WIDTH, HEIGHT)
    drawStrokes(previewContext, items)
    let layers = scaledLayersRef.current
    if (!layers) {
      layers = {
        derived,
        width: 0,
        height: 0,
        original: document.createElement('canvas'),
        shade: document.createElement('canvas'),
        light: document.createElement('canvas'),
        outline: document.createElement('canvas'),
        originalSource: null,
        shadeSource: null,
        lightSource: null,
        outlineSource: null,
      }
      scaledLayersRef.current = layers
    }
    const originalSource = hdLayers?.original ?? derived.original
    const shadeSource = hdLayers?.shade ?? derived.shade
    const lightSource = hdLayers?.light ?? derived.light
    if (layers.derived !== derived || layers.width !== width || layers.height !== height
      || layers.originalSource !== originalSource || layers.shadeSource !== shadeSource || layers.lightSource !== lightSource) {
      if (!drawScaledLayer(originalSource, layers.original, width, height)
        || !drawScaledLayer(shadeSource, layers.shade, width, height)
        || !drawScaledLayer(lightSource, layers.light, width, height)) return
      layers.derived = derived
      layers.width = width
      layers.height = height
      layers.originalSource = originalSource
      layers.shadeSource = shadeSource
      layers.lightSource = lightSource
      layers.outlineSource = null
    }
    const outlineSource = fixedHd ?? derived.fixed
    if (layers.outlineSource !== outlineSource) {
      if (!drawScaledLayer(outlineSource, layers.outline, width, height)) return
      layers.outlineSource = outlineSource
    }
    const paint = paintCanvasRef.current ?? document.createElement('canvas')
    paintCanvasRef.current = paint
    if (paint.width !== width || paint.height !== height) {
      paint.width = width
      paint.height = height
    }
    const paintContext = paint.getContext('2d')
    if (!paintContext) return
    paintContext.setTransform(1, 0, 0, 1, 0, 0)
    paintContext.globalCompositeOperation = 'source-over'
    paintContext.globalAlpha = 1
    paintContext.clearRect(0, 0, width, height)
    paintContext.drawImage(preview, 0, 0, width, height)
    paintContext.globalCompositeOperation = 'destination-in'
    paintContext.drawImage(layers.original, 0, 0, width, height)
    paintContext.globalCompositeOperation = 'source-over'
    composeDerived(derived, paint, undefined, animal, {
      width,
      height,
      outline: layers.outline,
      output: target,
      layers,
      paintClipped: true,
    })
    const targetContext = target.getContext('2d')
    if (!targetContext) return
    targetContext.globalCompositeOperation = 'destination-over'
    targetContext.drawImage(preview, 0, 0, width, height)
    targetContext.globalCompositeOperation = 'source-over'
  }, [animal, derived, fixedHd, hdLayers])

  const scheduleRender = useCallback((items: Stroke[]) => {
    cancelAnimationFrame(frameRef.current)
    frameRef.current = requestAnimationFrame(() => render(items))
  }, [render])

  useEffect(() => {
    scheduleRender(strokes)
    return () => cancelAnimationFrame(frameRef.current)
  }, [scheduleRender, strokes])

  useEffect(() => {
    const target = canvasRef.current
    if (!target) return
    const observer = new ResizeObserver(() => scheduleRender(strokes))
    observer.observe(target)
    return () => observer.disconnect()
  }, [scheduleRender, strokes])

  const pointFromEvent = (event: PointerEvent<HTMLCanvasElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect()
    return { x: ((event.clientX - bounds.left) / bounds.width) * WIDTH, y: ((event.clientY - bounds.top) / bounds.height) * HEIGHT }
  }
  const startStroke = (event: PointerEvent<HTMLCanvasElement>) => {
    event.preventDefault()
    activePointer.current = event.pointerId
    event.currentTarget.setPointerCapture(event.pointerId)
    const point = pointFromEvent(event)
    setStrokes((previous) => [...previous, { color, points: [point] }])
  }
  const continueStroke = (event: PointerEvent<HTMLCanvasElement>) => {
    if (activePointer.current !== event.pointerId) return
    event.preventDefault()
    const point = pointFromEvent(event)
    setStrokes((previous) => {
      const next = previous.slice()
      const current = next[next.length - 1]
      if (current) next[next.length - 1] = { ...current, points: [...current.points, point] }
      return next
    })
  }
  const endStroke = (event: PointerEvent<HTMLCanvasElement>) => {
    if (activePointer.current !== event.pointerId) return
    activePointer.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
  }
  const release = async () => onRelease(animal.id, await createReleaseParts(strokes, animal, derived))

  return (
    <>
      <div className="drawing-stage">
        <canvas
          aria-label={`Draw anywhere to color your ${animal.name}`}
          className="drawing-canvas"
          onPointerDown={startStroke}
          onPointerMove={continueStroke}
          onPointerUp={endStroke}
          onPointerCancel={endStroke}
          ref={canvasRef}
        />
      </div>
      <div className="editor-actions">
        <button className="undo-button" disabled={strokes.length === 0} onClick={() => setStrokes((previous) => previous.slice(0, -1))} type="button">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 5 10l4-4M5 10h8a6 6 0 1 1 0 12h-2" /></svg>
          Undo
        </button>
        <button className="release-button" onClick={release} type="button">
          Release my dino
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13m-5-5 5 5-5 5" /></svg>
        </button>
      </div>
    </>
  )
}
