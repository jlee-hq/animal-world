import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { composeDerived, loadAnimal, splitAnimal, TRICERATOPS, type DerivedAnimal, type RasterAnimal, type RasterPartImage } from './animals'

type Point = { x: number; y: number }
type Stroke = { color: string; points: Point[] }
const WIDTH = 600
const HEIGHT = 400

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
export async function createReleaseParts(items: Stroke[], species: RasterAnimal = TRICERATOPS): Promise<RasterPartImage[]> {
  const paint = document.createElement('canvas')
  paint.width = 1536
  paint.height = 1024
  const paintContext = paint.getContext('2d')
  if (!paintContext) throw new Error('Canvas 2D context is unavailable')
  paintContext.scale(1536 / WIDTH, 1024 / HEIGHT)
  drawStrokes(paintContext, items)
  const derived = await loadAnimal(species)
  return splitAnimal(composeDerived(derived, paint, undefined, species), derived, species)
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
  const activePointer = useRef<number | null>(null)
  const frameRef = useRef(0)
  const [strokes, setStrokes] = useState<Stroke[]>([])

  const render = useCallback((items: Stroke[]) => {
    const target = canvasRef.current
    const ctx = target?.getContext('2d')
    if (!target || !ctx) return
    const bounds = target.getBoundingClientRect()
    const ratio = window.devicePixelRatio || 1
    const width = Math.max(1, Math.round(bounds.width * ratio))
    const height = Math.max(1, Math.round(bounds.height * ratio))
    if (target.width !== width || target.height !== height) {
      target.width = width
      target.height = height
    }
    ctx.setTransform(width / WIDTH, 0, 0, height / HEIGHT, 0, 0)
    ctx.clearRect(0, 0, WIDTH, HEIGHT)
    drawStrokes(ctx, items)
    ctx.globalCompositeOperation = 'destination-over'
    ctx.drawImage(derived.base, 0, 0, WIDTH, HEIGHT)
    ctx.globalCompositeOperation = 'multiply'
    ctx.drawImage(derived.shade, 0, 0, WIDTH, HEIGHT)
    ctx.globalCompositeOperation = 'screen'
    ctx.globalAlpha = 0.5
    ctx.drawImage(derived.light, 0, 0, WIDTH, HEIGHT)
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
    ctx.drawImage(derived.fixed, 0, 0, WIDTH, HEIGHT)
  }, [derived])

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
  const release = async () => onRelease(animal.id, await createReleaseParts(strokes, animal))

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
