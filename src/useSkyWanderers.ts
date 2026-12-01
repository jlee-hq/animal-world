import { useLayoutEffect, type RefObject } from 'react'

const VIEW_WIDTH = 1000
const VIEW_HEIGHT = 560
const ANIMAL_WIDTH = 230
const ANIMAL_HEIGHT = ANIMAL_WIDTH * 1024 / 1536
const SKY_TOP = 40
const SKY_BOTTOM = 230
const SPACING = 0.9

type Point = { x: number; y: number }
type SkyBounds = { width: number; top: number; bottom: number }
type Flyer = {
  element: SVGGElement
  body: SVGGElement | null
  wings: SVGGElement[]
  x: number
  y: number
  targetX: number
  targetY: number
  speed: number
  scale: number
  baseScale: number
  facing: number
  phase: number
  mode: 'flap' | 'glide'
  modeUntil: number
  active: boolean
  entering: boolean
  flyIn: boolean
}

function randomBetween(min: number, max: number) {
  return min + Math.random() * (max - min)
}

function setAttributeIfChanged(element: Element, name: string, value: string) {
  if (element.getAttribute(name) !== value) element.setAttribute(name, value)
}

export function useSkyWanderers(
  sceneRef: RefObject<HTMLDivElement | null>,
  layerRef: RefObject<SVGGElement | null>,
  creationKey: string,
) {
  useLayoutEffect(() => {
    const scene = sceneRef.current
    const layer = layerRef.current
    if (!scene || !layer) return

    const bounds = (): SkyBounds => {
      const { width, height } = scene.getBoundingClientRect()
      const ratio = width / Math.max(1, height)
      const visibleHeight = Math.min(VIEW_HEIGHT, VIEW_WIDTH / ratio)
      return {
        width: Math.min(VIEW_WIDTH, VIEW_HEIGHT * ratio),
        top: (VIEW_HEIGHT - visibleHeight) / 2,
        bottom: (VIEW_HEIGHT + visibleHeight) / 2,
      }
    }
    const initialBounds = bounds()
    let visibleWidth = initialBounds.width
    let visibleTop = initialBounds.top
    let visibleBottom = initialBounds.bottom
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const elements = Array.from(layer.querySelectorAll<SVGGElement>(':scope > .sky-instance'))
    const flyers: Flyer[] = elements.map((element, index) => {
      const created = element.dataset.created === 'true'
      const entering = created && element.dataset.entering === 'true'
      const baseScale = randomBetween(0.45, 0.75)
      const scale = baseScale * (visibleWidth < 600 ? 0.85 : 1)
      const yRange = Math.max(1, SKY_BOTTOM - SKY_TOP - ANIMAL_HEIGHT * scale)
      const y = SKY_TOP + ANIMAL_HEIGHT * scale / 2 + randomBetween(0, yRange)
      const now = performance.now() / 1000
      return {
        element,
        body: element.querySelector<SVGGElement>('[data-body-bob]'),
        wings: Array.from(element.querySelectorAll<SVGGElement>('[data-motion="wing"]')),
        x: visibleWidth * (index + 1) / (elements.length + 1),
        y,
        targetX: visibleWidth * (index + 1) / (elements.length + 1),
        targetY: y,
        speed: randomBetween(40, 70),
        scale,
        baseScale,
        facing: 1,
        phase: Math.random() * Math.PI * 2,
        mode: 'flap',
        modeUntil: now + randomBetween(2.2, 4),
        active: element.dataset.active === 'true',
        entering,
        flyIn: entering && !reducedMotion.matches,
      }
    })

    const yBounds = (scale: number) => ({
      min: Math.max(SKY_TOP, visibleTop) + ANIMAL_HEIGHT * scale / 2,
      max: Math.min(SKY_BOTTOM, visibleBottom) - ANIMAL_HEIGHT * scale / 2,
    })
    const xBounds = (scale: number, width: number) => ({
      left: ANIMAL_WIDTH * scale / 2 + 12,
      right: Math.max(ANIMAL_WIDTH * scale / 2 + 12, width - ANIMAL_WIDTH * scale / 2 - 12),
    })
    const gapFor = (a: Flyer, b: Flyer) => SPACING * ANIMAL_WIDTH * (a.scale + b.scale) / 2
    const scorePoint = (flyer: Flyer, point: Point) => flyers.reduce((score, other) => {
      if (other === flyer) return score
      const gap = gapFor(flyer, other)
      const current = Math.hypot(point.x - other.x, (point.y - other.y) * 1.2)
      const target = Math.hypot(point.x - other.targetX, (point.y - other.targetY) * 1.2)
      return score + (current < gap ? -500 - (gap - current) * 6 : Math.min(current - gap, 160) * 0.04)
        + (target < gap ? -500 - (gap - target) * 6 : Math.min(target - gap, 160) * 0.04)
    }, 0)
    const pickTarget = (flyer: Flyer, width: number): Point => {
      let best: Point = { x: flyer.x, y: flyer.y }
      let bestScore = -Infinity
      const range = yBounds(flyer.scale)
      const horizontal = xBounds(flyer.scale, width)
      for (let attempt = 0; attempt < 12; attempt += 1) {
        const point = {
          x: randomBetween(horizontal.left, horizontal.right),
          y: randomBetween(range.min, range.max),
        }
        const score = scorePoint(flyer, point)
        if (score > bestScore) {
          best = point
          bestScore = score
        }
      }
      return best
    }

    const ambient = flyers.filter((flyer) => flyer.element.dataset.created !== 'true')
    ambient.forEach((flyer, index) => {
      const horizontal = xBounds(flyer.scale, visibleWidth)
      flyer.x = horizontal.left + (index + 1) / (ambient.length + 1) * (horizontal.right - horizontal.left)
      flyer.y = index % 2 === 0 ? yBounds(flyer.scale).min + 14 : yBounds(flyer.scale).max - 12
      flyer.targetX = flyer.x
      flyer.targetY = flyer.y
    })
    for (const flyer of flyers) {
      if (flyer.element.dataset.created !== 'true') continue
      const target = pickTarget(flyer, visibleWidth)
      flyer.targetX = target.x
      flyer.targetY = target.y
      if (flyer.entering && !reducedMotion.matches) {
        const fromLeft = target.x < visibleWidth / 2
        flyer.x = fromLeft ? -ANIMAL_WIDTH * flyer.scale * 0.6 : visibleWidth + ANIMAL_WIDTH * flyer.scale * 0.6
        flyer.y = target.y
        flyer.facing = fromLeft ? 1 : -1
        flyer.flyIn = true
      } else {
        flyer.x = target.x
        flyer.y = target.y
        flyer.flyIn = false
      }
    }

    const setTransform = (flyer: Flyer, now: number, bank = 0) => {
      const bob = reducedMotion.matches ? 0 : Math.sin(now * 2.1 + flyer.phase) * 2.2
      setAttributeIfChanged(
        flyer.element,
        'transform',
        `translate(${flyer.x.toFixed(2)} ${flyer.y.toFixed(2)}) scale(${(flyer.facing * flyer.scale).toFixed(3)} ${flyer.scale.toFixed(3)}) rotate(${bank.toFixed(2)} ${ANIMAL_WIDTH / 2} ${ANIMAL_HEIGHT / 2}) translate(${-ANIMAL_WIDTH / 2} ${-ANIMAL_HEIGHT / 2})`,
      )
      if (flyer.body) setAttributeIfChanged(flyer.body, 'transform', `translate(0 ${bob.toFixed(2)})`)
      for (const wing of flyer.wings) {
        const pivot = wing.dataset.pivot?.split(',').map(Number) ?? []
        if (pivot.length !== 2) continue
        const phase = Number(wing.dataset.phase) || 0
        const angle = reducedMotion.matches
          ? 0
          : flyer.mode === 'flap'
            ? Math.sin(now * Math.PI * 5 + phase) * 6
            : Math.cos(phase) * 3
        setAttributeIfChanged(wing, 'transform', `rotate(${angle.toFixed(2)} ${pivot[0]} ${pivot[1]})`)
      }
    }
    const sortByDepth = () => {
      const sorted = [...flyers].sort((a, b) => a.scale - b.scale)
      const current = Array.from(layer.children)
      if (current.some((element, index) => element !== sorted[index]?.element)) {
        for (const flyer of sorted) layer.appendChild(flyer.element)
      }
    }
    const spreadOnNarrowView = (width: number) => {
      const sorted = flyers.filter((flyer) => !flyer.flyIn).sort((a, b) => a.scale - b.scale)
      if (width >= 600 || !sorted.length) return
      sorted.forEach((flyer, index) => {
        const fraction = sorted.length > 1 ? index / (sorted.length - 1) : 0.5
        const horizontal = xBounds(flyer.scale, width)
        const vertical = yBounds(flyer.scale)
        flyer.x = horizontal.left + fraction * (horizontal.right - horizontal.left)
        flyer.y = vertical.min + fraction * (vertical.max - vertical.min)
        flyer.targetX = flyer.x
        flyer.targetY = flyer.y
        flyer.facing = 1
      })
      for (const flyer of sorted) {
        const target = pickTarget(flyer, width)
        flyer.targetX = target.x
        flyer.targetY = target.y
      }
      sortByDepth()
    }
    const setStill = () => {
      const width = bounds().width
      const currentBounds = bounds()
      visibleWidth = width
      visibleTop = currentBounds.top
      visibleBottom = currentBounds.bottom
      for (const flyer of flyers) {
        flyer.flyIn = false
        setAttributeIfChanged(flyer.element, 'data-fly-in', 'false')
      }
      if (width < 600) spreadOnNarrowView(width)
      for (const flyer of flyers) {
        if (width < 600) {
          flyer.targetX = flyer.x
          flyer.targetY = flyer.y
          setTransform(flyer, 0)
          continue
        }
        const point = pickTarget(flyer, width)
        flyer.x = point.x
        flyer.y = point.y
        flyer.targetX = point.x
        flyer.targetY = point.y
        flyer.flyIn = false
        flyer.facing = 1
        setAttributeIfChanged(flyer.element, 'data-fly-in', 'false')
        setTransform(flyer, 0)
      }
      sortByDepth()
    }
    const now = performance.now() / 1000
    spreadOnNarrowView(visibleWidth)
    for (const flyer of flyers) {
      setAttributeIfChanged(flyer.element, 'data-fly-in', String(flyer.flyIn))
      setTransform(flyer, now)
    }
    sortByDepth()

    let lastTime = 0
    let frame = 0
    const tick = (timestamp: number) => {
      if (reducedMotion.matches) {
        setStill()
        frame = 0
        return
      }
      const now = timestamp / 1000
      const dt = lastTime ? Math.min(0.06, (timestamp - lastTime) / 1000) : 0
      lastTime = timestamp
      const currentBounds = bounds()
      visibleWidth = currentBounds.width
      visibleTop = currentBounds.top
      visibleBottom = currentBounds.bottom
      for (const flyer of flyers) {
        if (!flyer.active) continue
        const horizontal = xBounds(flyer.scale, visibleWidth)
        if (flyer.flyIn && flyer.x >= horizontal.left && flyer.x <= horizontal.right) {
          flyer.flyIn = false
          setAttributeIfChanged(flyer.element, 'data-fly-in', 'false')
          setAttributeIfChanged(flyer.element, 'data-arrival-fade', 'true')
        }
        if (!flyer.flyIn && (flyer.x < horizontal.left || flyer.x > horizontal.right)) {
          flyer.x = Math.min(horizontal.right, Math.max(horizontal.left, flyer.x))
          const target = pickTarget(flyer, visibleWidth)
          flyer.targetX = target.x
          flyer.targetY = target.y
        }
        if (now >= flyer.modeUntil) {
          flyer.mode = flyer.mode === 'flap' ? 'glide' : 'flap'
          flyer.modeUntil = now + (flyer.mode === 'flap' ? randomBetween(2.2, 4) : randomBetween(1.5, 4))
        }
        const dx = flyer.targetX - flyer.x
        const dy = flyer.targetY - flyer.y
        const distance = Math.hypot(dx, dy)
        if (distance < 4) {
          const target = pickTarget(flyer, visibleWidth)
          flyer.targetX = target.x
          flyer.targetY = target.y
          flyer.speed = randomBetween(40, 70)
        } else {
          const step = Math.min(distance, flyer.speed * dt)
          const nextX = flyer.x + dx / distance * step
          const nextY = flyer.y + dy / distance * step
          const blocked = !flyer.flyIn && flyers.some((other) => {
            if (other === flyer) return false
            const gap = gapFor(flyer, other)
            const currentDistance = Math.hypot(flyer.x - other.x, (flyer.y - other.y) * 1.2)
            const nextDistance = Math.hypot(nextX - other.x, (nextY - other.y) * 1.2)
            return nextDistance < gap && nextDistance < currentDistance
          })
          if (blocked) {
            const target = pickTarget(flyer, visibleWidth)
            flyer.targetX = target.x
            flyer.targetY = target.y
          } else {
            flyer.x = nextX
            flyer.y = nextY
            flyer.facing = dx < 0 ? -1 : 1
          }
        }
        const verticalDirection = dy / Math.max(1, distance)
        setTransform(flyer, now, Math.max(-6, Math.min(6, verticalDirection * 6)))
      }
      frame = requestAnimationFrame(tick)
    }
    const observer = new ResizeObserver(() => {
      const currentBounds = bounds()
      visibleWidth = currentBounds.width
      visibleTop = currentBounds.top
      visibleBottom = currentBounds.bottom
      for (const flyer of flyers) flyer.scale = flyer.baseScale * (visibleWidth < 600 ? 0.85 : 1)
      if (visibleWidth < 600) {
        spreadOnNarrowView(visibleWidth)
        for (const flyer of flyers) setTransform(flyer, performance.now() / 1000)
        return
      }
      for (const flyer of flyers) {
        if (flyer.flyIn) continue
        const horizontal = xBounds(flyer.scale, visibleWidth)
        flyer.x = Math.min(horizontal.right, Math.max(horizontal.left, flyer.x))
        const target = pickTarget(flyer, visibleWidth)
        flyer.targetX = target.x
        flyer.targetY = target.y
        setTransform(flyer, performance.now() / 1000)
      }
    })
    observer.observe(scene)
    const onMotionChange = () => {
      lastTime = 0
      if (reducedMotion.matches) setStill()
      else if (!frame) frame = requestAnimationFrame(tick)
    }
    reducedMotion.addEventListener('change', onMotionChange)
    if (reducedMotion.matches) setStill()
    else frame = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      reducedMotion.removeEventListener('change', onMotionChange)
    }
  }, [creationKey, layerRef, sceneRef])
}
