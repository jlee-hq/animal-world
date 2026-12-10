import { useLayoutEffect, useRef, type RefObject } from 'react'
import { motionTime, MOTION_PACE, MOTION_SWING } from './motion'
import type { SkyGeometry } from './worlds'
import type { AnimalId, WorldId } from './animalSpecs'
import { getAnimal } from './animals'

const ANIMAL_WIDTH = 230
const ANIMAL_HEIGHT = ANIMAL_WIDTH * 512 / 768
const OCEAN_SWIM_ENTRY_SECONDS: Record<string, number> = {
  jellyfish: 5.5,
  seaturtle: 5.5,
  shark: 5.5,
  whale: 5.2,
}
const OCEAN_SIZE_FACTOR = 0.6
const OCEAN_NARROW_SCALE = 0.49
const JELLYFISH_CONTRACTION_FRACTION = 0.3
const JELLYFISH_VERTICAL_SPEED = 42

type Point = { x: number; y: number }
type SkyBounds = { width: number; top: number; bottom: number }
type Flyer = {
  id: string
  element: SVGGElement
  body: SVGGElement | null
  wings: SVGGElement[]
  x: number
  y: number
  targetX: number
  targetY: number
  speed: number
  cruiseSpeed: number
  scale: number
  baseScale: number
  facing: number
  pendingFacing: number
  pendingFacingDistance: number
  phase: number
  strokePhase: number
  mode: 'flap' | 'glide'
  modeUntil: number
  active: boolean
  created: boolean
  entranceStarted: boolean
  entering: boolean
  leaving: boolean
  exitDirection: number
  exitNotified: boolean
  pauseUntil: number
}

type FlyerState = Omit<Flyer, 'element' | 'body' | 'wings'>
const savedFlyers = new Map<string, FlyerState>()

function randomBetween(min: number, max: number) {
  return min + Math.random() * (max - min)
}

function setAttributeIfChanged(element: Element, name: string, value: string) {
  if (element.getAttribute(name) !== value) element.setAttribute(name, value)
}

function turtlePower(phase: number) {
  const cycle = ((phase / (Math.PI * 2)) % 1 + 1) % 1
  if (cycle < 0.4) {
    const t = cycle / 0.4
    return t * t * (3 - 2 * t)
  }
  const t = (cycle - 0.4) / 0.6
  return 1 - t * t * (3 - 2 * t)
}

function jellyfishPulseSpeed(phaseCycle: number) {
  return phaseCycle < JELLYFISH_CONTRACTION_FRACTION
    ? -JELLYFISH_VERTICAL_SPEED
    : JELLYFISH_VERTICAL_SPEED * JELLYFISH_CONTRACTION_FRACTION / (1 - JELLYFISH_CONTRACTION_FRACTION) * 0.9
}

export function useSkyWanderers(
  sceneRef: RefObject<HTMLDivElement | null>,
  layerRef: RefObject<SVGGElement | null>,
  creationKey: string,
  paused: boolean,
  onActorExited: (id: string) => void,
  geometry: SkyGeometry,
  viewWidth: number,
  viewHeight: number,
  worldId: WorldId,
) {
  const pausedRef = useRef(paused)
  const loopRef = useRef<{ pause: () => void; resume: () => void } | null>(null)

  useLayoutEffect(() => {
    pausedRef.current = paused
    if (paused) {
      layerRef.current?.querySelectorAll('[data-whale-displacement]').forEach((filter) => {
        setAttributeIfChanged(filter, 'scale', '0')
      })
    }
  }, [layerRef, paused])

  useLayoutEffect(() => {
    const scene = sceneRef.current
    const layer = layerRef.current
    if (!scene || !layer) return

    const bounds = (): SkyBounds => {
      const { width, height } = scene.getBoundingClientRect()
      const ratio = width / Math.max(1, height)
      const visibleHeight = Math.min(viewHeight, viewWidth / ratio)
      return {
        width: Math.min(viewWidth, viewHeight * ratio),
        top: (viewHeight - visibleHeight) / 2,
        bottom: (viewHeight + visibleHeight) / 2,
      }
    }
    const initialBounds = bounds()
    let visibleWidth = initialBounds.width
    let visibleTop = initialBounds.top
    let visibleBottom = initialBounds.bottom
    const elements = Array.from(layer.querySelectorAll<SVGGElement>(':scope > .sky-instance'))
    const presentIds = new Set(elements.map((element) => element.dataset.dinoId).filter((id): id is string => Boolean(id)))
    for (const id of savedFlyers.keys()) if (!presentIds.has(id)) savedFlyers.delete(id)
    const restoredIds = new Set<string>()
    const flyers: Flyer[] = elements.map((element, index) => {
      const id = element.dataset.dinoId ?? `flyer-${index}`
      const created = element.dataset.created === 'true'
      const saved = savedFlyers.get(id)
      const body = element.querySelector<SVGGElement>('[data-body-bob]')
      const wings = Array.from(element.querySelectorAll<SVGGElement>('[data-motion="wing"]'))
      if (saved) {
        restoredIds.add(id)
        return {
          ...saved,
          strokePhase: Number.isFinite(saved.strokePhase) ? saved.strokePhase : saved.phase,
          element,
          body,
          wings,
          active: element.dataset.active === 'true',
          created,
          leaving: element.dataset.leaving === 'true',
          exitNotified: false,
        }
      }
      const animal = getAnimal(element.dataset.animalId as AnimalId)
      const baseScale = (worldId === 'ocean' ? OCEAN_SIZE_FACTOR : randomBetween(0.45, 0.75)) * animal.scale
      const scale = baseScale * (visibleWidth < 600 ? (worldId === 'ocean' ? OCEAN_NARROW_SCALE : 0.85) : 1)
      const yRange = Math.max(1, geometry.bottom - geometry.top - ANIMAL_HEIGHT * scale)
      const y = geometry.top + ANIMAL_HEIGHT * scale / 2 + randomBetween(0, yRange)
      const now = motionTime(worldId)
      const speedRange = animal.skySpeed ?? [40, 70]
      const cruiseSpeed = randomBetween(speedRange[0], speedRange[1])
      return {
        id,
        element,
        body,
        wings,
        x: visibleWidth * (index + 1) / (elements.length + 1),
        y,
        targetX: visibleWidth * (index + 1) / (elements.length + 1),
        targetY: y,
        speed: cruiseSpeed,
        cruiseSpeed,
        scale,
        baseScale,
        facing: 1,
        pendingFacing: 0,
        pendingFacingDistance: 0,
        phase: Math.random() * Math.PI * 2,
        strokePhase: Math.random() * Math.PI * 2,
        mode: 'flap',
        modeUntil: now + randomBetween(2.2, 4),
        active: element.dataset.active === 'true',
        created,
        entranceStarted: !created,
        entering: false,
        leaving: element.dataset.leaving === 'true',
        exitDirection: 0,
        exitNotified: false,
        pauseUntil: created ? Number.POSITIVE_INFINITY : 0,
      }
    })

    const yBounds = (scale: number) => ({
      min: Math.max(geometry.top, visibleTop) + ANIMAL_HEIGHT * scale / 2,
      max: Math.min(geometry.bottom, visibleBottom) - ANIMAL_HEIGHT * scale / 2,
    })
    const xBounds = (scale: number, width: number) => ({
      left: ANIMAL_WIDTH * scale / 2 + geometry.horizontalInset,
      right: Math.max(ANIMAL_WIDTH * scale / 2 + geometry.horizontalInset, width - ANIMAL_WIDTH * scale / 2 - geometry.horizontalInset),
    })
    const gapFor = (a: Flyer, b: Flyer) => geometry.spacing * ANIMAL_WIDTH * (a.scale + b.scale) / 2
    const scorePoint = (flyer: Flyer, point: Point) => {
      let score = 0
      for (const other of flyers) {
        if (other === flyer || other.leaving) continue
        const gap = gapFor(flyer, other)
        const current = Math.hypot(point.x - other.x, (point.y - other.y) * 1.2)
        const target = Math.hypot(point.x - other.targetX, (point.y - other.targetY) * 1.2)
        score += (current < gap ? -500 - (gap - current) * 6 : Math.min(current - gap, 160) * 0.04)
          + (target < gap ? -500 - (gap - target) * 6 : Math.min(target - gap, 160) * 0.04)
      }
      return score
    }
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
    const updateFacingDuringWalk = (flyer: Flyer, dx: number, distance: number, step: number) => {
      const direction = Math.sign(dx)
      const horizontalDistance = Math.abs(dx / distance * step)
      if (!direction || horizontalDistance <= 0) return
      if (direction === flyer.facing) {
        flyer.pendingFacing = 0
        flyer.pendingFacingDistance = 0
        return
      }
      if (direction !== flyer.pendingFacing) {
        flyer.pendingFacing = direction
        flyer.pendingFacingDistance = 0
      }
      flyer.pendingFacingDistance += horizontalDistance
      if (flyer.pendingFacingDistance >= 8) {
        flyer.facing = direction
        flyer.pendingFacing = 0
        flyer.pendingFacingDistance = 0
      }
    }

    const ambient = flyers.filter((flyer) => !flyer.created && !restoredIds.has(flyer.id))
    ambient.forEach((flyer, index) => {
      const horizontal = xBounds(flyer.scale, visibleWidth)
      flyer.x = horizontal.left + (index + 1) / (ambient.length + 1) * (horizontal.right - horizontal.left)
      const vertical = yBounds(flyer.scale)
      flyer.y = flyer.element.dataset.animalId === 'jellyfish'
        ? (vertical.min + vertical.max) / 2
        : index % 2 === 0 ? vertical.min + 14 : vertical.max - 12
      flyer.targetX = flyer.x
      flyer.targetY = flyer.y
    })
    for (const flyer of flyers) {
      if (!flyer.created || restoredIds.has(flyer.id)) continue
      const target = pickTarget(flyer, visibleWidth)
      flyer.targetX = target.x
      flyer.targetY = target.y
      const animal = getAnimal(flyer.element.dataset.animalId as AnimalId)
      const jellyfish = animal.id === 'jellyfish'
      flyer.y = jellyfish ? yBounds(flyer.scale).max + ANIMAL_HEIGHT * flyer.scale / 2 + 1 : target.y
      flyer.x = jellyfish ? target.x : visibleWidth + ANIMAL_WIDTH * flyer.scale / 2 + 1
      flyer.facing = jellyfish ? 1 : -1
      flyer.pendingFacing = 0
      flyer.pendingFacingDistance = 0
      flyer.entering = true
      flyer.speed = animal.world === 'ocean'
        ? Math.hypot(flyer.targetX - flyer.x, flyer.targetY - flyer.y) / (MOTION_PACE * OCEAN_SWIM_ENTRY_SECONDS[animal.id])
        : flyer.cruiseSpeed * 1.3
    }

    const setTransform = (flyer: Flyer, now: number, bank = 0) => {
      const animal = getAnimal(flyer.element.dataset.animalId as AnimalId)
      const turtle = animal.id === 'seaturtle'
      const shark = animal.id === 'shark'
      const whale = animal.id === 'whale'
      const jellyfish = animal.id === 'jellyfish'
      const swimming = turtle || shark || whale
      const frontPhase = Number(flyer.wings.find((wing) => wing.dataset.partId === 'frontFlipper')?.dataset.phase) || 0
      const strokePhase = Number.isFinite(flyer.strokePhase) ? flyer.strokePhase : flyer.phase
      const cycle = ((strokePhase / (Math.PI * 2)) % 1 + 1) % 1
      const power = turtle || shark ? turtlePower(strokePhase + frontPhase)
        : whale ? (cycle < 0.5 ? Math.sin(cycle * Math.PI) : 0)
          : 0
      const jellyCycle = ((strokePhase / (Math.PI * 2)) % 1 + 1) % 1
      const contract = jellyCycle < JELLYFISH_CONTRACTION_FRACTION
        ? Math.sin(jellyCycle / JELLYFISH_CONTRACTION_FRACTION * Math.PI / 2)
        : 1 - (jellyCycle - JELLYFISH_CONTRACTION_FRACTION) / (1 - JELLYFISH_CONTRACTION_FRACTION)
      const bob = Math.sin(now * (animal.bodyBobRate ?? 2.1) * MOTION_PACE + flyer.phase)
        * (animal.bodyBobAmplitude ?? 2.2) * MOTION_SWING
      const pitch = turtle ? -3 * power : shark ? bank * 0.35 - 2.5 * power : whale ? -2 * power : 0
      const facing = animal.canMirror === false ? 1 : flyer.facing
      setAttributeIfChanged(
        flyer.element,
        'transform',
        `translate(${flyer.x.toFixed(2)} ${flyer.y.toFixed(2)}) scale(${(facing * flyer.scale).toFixed(3)} ${flyer.scale.toFixed(3)}) rotate(${(bank + pitch).toFixed(2)} ${ANIMAL_WIDTH / 2} ${ANIMAL_HEIGHT / 2}) translate(${-ANIMAL_WIDTH / 2} ${-ANIMAL_HEIGHT / 2})`,
      )
      if (flyer.created) setAttributeIfChanged(flyer.element, 'data-position-ready', 'true')
      setAttributeIfChanged(flyer.element, 'data-entering', String(flyer.entering))
      if (swimming) {
        setAttributeIfChanged(flyer.element, 'data-swim-power', power.toFixed(3))
        setAttributeIfChanged(flyer.element, 'data-swim-speed-factor', (turtle ? 0.55 + 0.9 * power : shark ? 0.82 + 0.48 * power : whale ? 0.28 + 1.2 * power : 1).toFixed(3))
        setAttributeIfChanged(flyer.element, 'data-swim-phase', flyer.strokePhase.toFixed(3))
      }
      if (whale) {
        const displacement = 80 * Math.sin(strokePhase)
        flyer.element.querySelectorAll('[data-whale-displacement]').forEach((filter) => {
          setAttributeIfChanged(filter, 'scale', displacement.toFixed(2))
        })
      }
      if (jellyfish) {
        setAttributeIfChanged(flyer.element, 'data-jelly-contract', contract.toFixed(3))
        setAttributeIfChanged(flyer.element, 'data-jelly-vertical-speed', jellyfishPulseSpeed(jellyCycle).toFixed(1))
        setAttributeIfChanged(flyer.element, 'data-jelly-phase', flyer.strokePhase.toFixed(3))
      }
      if (flyer.body) setAttributeIfChanged(flyer.body, 'transform', `translate(0 ${bob.toFixed(2)})`)
      for (const wing of flyer.wings) {
        const pivot = wing.dataset.pivot?.split(',').map(Number) ?? []
        if (pivot.length !== 2) continue
        const phase = Number(wing.dataset.phase) || 0
        const amplitude = Number(wing.dataset.motionAmplitude) || 6
        const rate = Number(wing.dataset.motionRate) || Math.PI * 5
        let angle: number
        if (swimming && wing.dataset.partId === 'frontFlipper') {
          const cycle = ((strokePhase + phase) / (Math.PI * 2) % 1 + 1) % 1
          const sweep = amplitude
          const startAngle = -Math.min(8, sweep / 3)
          angle = cycle < 0.4
            ? startAngle + sweep * cycle / 0.4
            : startAngle + sweep - sweep * (cycle - 0.4) / 0.6
        } else if (swimming && wing.dataset.partId === 'rearFlipper') {
          angle = Math.sin(strokePhase + phase + Math.PI / 4) * Math.min(10, amplitude)
        } else if (shark && wing.dataset.partId === 'tail') {
          angle = Math.sin(strokePhase + phase) * amplitude
        } else if (whale && wing.dataset.partId === 'flukes') {
          angle = Math.sin(strokePhase + phase) * amplitude
        } else if (jellyfish && wing.dataset.partId === 'bell') {
          const pivotX = pivot[0], pivotY = pivot[1]
          setAttributeIfChanged(wing, 'transform', `translate(${pivotX} ${pivotY}) scale(${(1 + 0.08 * contract).toFixed(3)} ${(1 - 0.14 * contract).toFixed(3)}) translate(${-pivotX} ${-pivotY})`)
          continue
        } else if (jellyfish && wing.dataset.partId === 'tentacles') {
          angle = Math.sin(strokePhase + phase) * amplitude * (1 - 0.3 * contract)
        } else {
          angle = (flyer.mode === 'flap'
            ? Math.sin(now * rate * MOTION_PACE + phase) * amplitude
            : Math.cos(phase) * 3) * MOTION_SWING
        }
        const bands = Array.from(wing.querySelectorAll<SVGGElement>('[data-bend-band]'))
        if (bands.length) {
          for (const band of bands) {
            const fraction = Number(band.dataset.bendFraction) || 1
            setAttributeIfChanged(band, 'transform', `rotate(${(angle * fraction).toFixed(2)} ${pivot[0]} ${pivot[1]})`)
          }
        } else setAttributeIfChanged(wing, 'transform', `rotate(${angle.toFixed(2)} ${pivot[0]} ${pivot[1]})`)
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
      const sorted = flyers.filter((flyer) => !flyer.entering && !flyer.leaving).sort((a, b) => a.scale - b.scale)
      if (width >= 600 || !sorted.length) return
      sorted.forEach((flyer, index) => {
        const fraction = sorted.length > 1 ? index / (sorted.length - 1) : 0.5
        const horizontal = xBounds(flyer.scale, width)
        const vertical = yBounds(flyer.scale)
        flyer.x = horizontal.left + fraction * (horizontal.right - horizontal.left)
        flyer.y = vertical.min + fraction * (vertical.max - vertical.min)
        flyer.targetX = flyer.x
        flyer.targetY = flyer.y
        flyer.pendingFacing = 0
        flyer.pendingFacingDistance = 0
      })
      for (const flyer of sorted) {
        const target = pickTarget(flyer, width)
        flyer.targetX = target.x
        flyer.targetY = target.y
      }
      sortByDepth()
    }
    const now = motionTime(worldId)
    if (flyers.some((flyer) => !flyer.created && !restoredIds.has(flyer.id))) spreadOnNarrowView(visibleWidth)
    for (const flyer of flyers) {
      setTransform(flyer, now)
    }
    sortByDepth()

    let lastTime = 0
    let frame = 0
    let running = false
    let disposed = false
    let layoutDirty = false
    const observedRect = scene.getBoundingClientRect()
    let observedWidth = observedRect.width
    let observedHeight = observedRect.height
    const tick = (timestamp: number) => {
      frame = 0
      if (pausedRef.current || disposed) {
        stopLoop()
        return
      }
      const now = motionTime(worldId, timestamp)
      const dt = lastTime ? Math.min(0.06, (timestamp - lastTime) / 1000) : 0
      lastTime = timestamp
      const currentBounds = bounds()
      visibleWidth = currentBounds.width
      visibleTop = currentBounds.top
      visibleBottom = currentBounds.bottom
      for (const flyer of flyers) {
        const animal = getAnimal(flyer.element.dataset.animalId as AnimalId)
        const turtle = animal.id === 'seaturtle'
        const shark = animal.id === 'shark'
        const whale = animal.id === 'whale'
        const jellyfish = animal.id === 'jellyfish'
        const swimming = turtle || shark || whale
        if (swimming && !Number.isFinite(flyer.strokePhase)) flyer.strokePhase = flyer.phase
        const frontPhase = Number(flyer.wings.find((wing) => wing.dataset.partId === 'frontFlipper')?.dataset.phase) || 0
        const travelStroke = flyer.entering || flyer.leaving
          || (flyer.active && Math.hypot(flyer.targetX - flyer.x, flyer.targetY - flyer.y) > 4)
        const strokeRate = turtle ? (travelStroke ? 1.05 : 0.55) : shark ? 1.4 : 0.6
        if (swimming) flyer.strokePhase += dt * Math.PI * 2 * strokeRate
        else if (jellyfish) flyer.strokePhase += dt * Math.PI * 2 * 0.75
        const phaseCycle = ((flyer.strokePhase / (Math.PI * 2)) % 1 + 1) % 1
        const propulsion = turtle || shark ? turtlePower(flyer.strokePhase + frontPhase)
          : whale && phaseCycle < 0.5 ? Math.sin(phaseCycle * Math.PI) : 0
        const swimFactor = turtle ? 0.55 + 0.9 * propulsion
          : shark ? 0.82 + 0.48 * propulsion
            : whale ? 0.28 + 1.2 * propulsion : 1
        if (flyer.leaving) {
          if (!flyer.exitDirection) {
            flyer.exitDirection = flyer.x < visibleWidth / 2 ? -1 : 1
            flyer.targetX = flyer.exitDirection < 0
              ? -ANIMAL_WIDTH * flyer.scale / 2 - 2
              : visibleWidth + ANIMAL_WIDTH * flyer.scale / 2 + 2
            flyer.targetY = flyer.y
            flyer.speed *= 1.3
            flyer.entering = false
            flyer.entranceStarted = true
          }
          const direction = flyer.exitDirection
          const step = flyer.speed * swimFactor * MOTION_PACE * dt
          flyer.x += direction * step
          updateFacingDuringWalk(flyer, direction * step, step, step)
          setTransform(flyer, now)
          const halfWidth = ANIMAL_WIDTH * flyer.scale / 2
          if (!flyer.exitNotified && (flyer.x < -halfWidth || flyer.x > visibleWidth + halfWidth)) {
            flyer.exitNotified = true
            onActorExited(flyer.id)
          }
          continue
        }
        if (flyer.created && !flyer.entranceStarted) {
          if (flyer.element.dataset.positionReady === 'true' && flyer.element.dataset.entranceReady === 'true') {
            flyer.entranceStarted = true
            flyer.mode = 'flap'
            flyer.modeUntil = now + randomBetween(2.2, 4)
          }
          setTransform(flyer, now)
          continue
        }
        if (flyer.entering) {
          if (now >= flyer.modeUntil) {
            flyer.mode = flyer.mode === 'flap' ? 'glide' : 'flap'
            flyer.modeUntil = now + (flyer.mode === 'flap' ? randomBetween(2.2, 4) : randomBetween(1.5, 4))
          }
          const dx = flyer.targetX - flyer.x
          const dy = flyer.targetY - flyer.y
          const distance = Math.hypot(dx, dy)
          const step = flyer.speed * MOTION_PACE * dt
          if (distance < 4 || step >= distance) {
            flyer.x = flyer.targetX
            flyer.y = flyer.targetY
            flyer.entering = false
            flyer.speed = flyer.cruiseSpeed
            flyer.pauseUntil = now + 1
            flyer.modeUntil = now + randomBetween(2.2, 4)
          } else {
            flyer.x += dx / distance * step
            flyer.y += dy / distance * step
          }
          const verticalDirection = dy / Math.max(1, distance)
          setTransform(flyer, now, Math.max(-6, Math.min(6, verticalDirection * 6 * MOTION_SWING)))
          continue
        }
        if (flyer.created && now < flyer.pauseUntil) {
          setTransform(flyer, now)
          continue
        }
        if (!flyer.active) continue
        const horizontal = xBounds(flyer.scale, visibleWidth)
        if (flyer.x < horizontal.left || flyer.x > horizontal.right) {
          flyer.x = Math.min(horizontal.right, Math.max(horizontal.left, flyer.x))
          const target = pickTarget(flyer, visibleWidth)
          flyer.targetX = target.x
          flyer.targetY = jellyfish ? flyer.y : target.y
        }
        if (!swimming && !jellyfish && now >= flyer.modeUntil) {
          flyer.mode = flyer.mode === 'flap' ? 'glide' : 'flap'
          flyer.modeUntil = now + (flyer.mode === 'flap' ? randomBetween(2.2, 4) : randomBetween(1.5, 4))
        }
        const dx = flyer.targetX - flyer.x
        const dy = jellyfish ? 0 : flyer.targetY - flyer.y
        const distance = Math.hypot(dx, dy)
        if (distance < 4) {
          const target = pickTarget(flyer, visibleWidth)
          flyer.targetX = target.x
          flyer.targetY = jellyfish ? flyer.y : target.y
          const speedRange = getAnimal(flyer.element.dataset.animalId as AnimalId).skySpeed ?? [40, 70]
          flyer.cruiseSpeed = randomBetween(speedRange[0], speedRange[1])
          flyer.speed = flyer.cruiseSpeed
        } else {
          const step = Math.min(distance, flyer.speed * swimFactor * MOTION_PACE * dt)
          const nextX = flyer.x + dx / distance * step
          const nextY = jellyfish ? flyer.y : flyer.y + dy / distance * step
          const blocked = flyers.some((other) => {
            if (other === flyer || other.leaving) return false
            const gap = gapFor(flyer, other)
            const currentDistance = Math.hypot(flyer.x - other.x, (flyer.y - other.y) * 1.2)
            const nextDistance = Math.hypot(nextX - other.x, (nextY - other.y) * 1.2)
            return nextDistance < gap && nextDistance < currentDistance
          })
          if (blocked) {
            const target = pickTarget(flyer, visibleWidth)
            flyer.targetX = target.x
            flyer.targetY = jellyfish ? flyer.y : target.y
          } else {
            flyer.x = nextX
            flyer.y = nextY
            updateFacingDuringWalk(flyer, dx, distance, step)
          }
        }
        if (jellyfish) {
          const vertical = yBounds(flyer.scale)
          const bandHeight = Math.max(1, vertical.max - vertical.min)
          const softMargin = bandHeight * 0.18
          const softTarget = Math.min(vertical.max - softMargin, Math.max(vertical.min + softMargin, flyer.y))
          flyer.targetY += (softTarget - flyer.targetY) * Math.min(1, dt * 2)
          const phaseSpeed = jellyfishPulseSpeed(phaseCycle)
          const distanceToEdge = phaseSpeed < 0 ? flyer.y - vertical.min : vertical.max - flyer.y
          const edgeScale = Math.max(0.2, Math.min(1, distanceToEdge / softMargin))
          const pulseSpeed = phaseSpeed * edgeScale
          const targetNudge = Math.max(
            -Math.abs(pulseSpeed) * 0.2,
            Math.min(Math.abs(pulseSpeed) * 0.2, (flyer.targetY - flyer.y) * 0.08),
          )
          const safetyMargin = softMargin * 0.25
          flyer.y = Math.max(
            vertical.min - safetyMargin,
            Math.min(vertical.max + safetyMargin, flyer.y + (pulseSpeed + targetNudge) * MOTION_PACE * dt),
          )
        }
        const verticalDirection = dy / Math.max(1, distance)
        setTransform(flyer, now, Math.max(-6, Math.min(6, verticalDirection * 6 * MOTION_SWING)))
      }
      if (pausedRef.current || disposed) stopLoop()
      else frame = requestAnimationFrame(tick)
    }
    const applyLayout = () => {
      const rect = scene.getBoundingClientRect()
      observedWidth = rect.width
      observedHeight = rect.height
      const currentBounds = bounds()
      visibleWidth = currentBounds.width
      visibleTop = currentBounds.top
      visibleBottom = currentBounds.bottom
      for (const flyer of flyers) {
        if (!flyer.entering) flyer.scale = flyer.baseScale * (visibleWidth < 600 ? 0.85 : 1)
      }
      if (visibleWidth < 600) {
        spreadOnNarrowView(visibleWidth)
        for (const flyer of flyers) setTransform(flyer, motionTime(worldId))
        layoutDirty = false
        return
      }
      for (const flyer of flyers) {
        if (flyer.leaving) {
          setTransform(flyer, motionTime(worldId))
          continue
        }
        if (flyer.entering) {
          setTransform(flyer, motionTime(worldId))
          continue
        }
        const horizontal = xBounds(flyer.scale, visibleWidth)
        flyer.x = Math.min(horizontal.right, Math.max(horizontal.left, flyer.x))
        const target = pickTarget(flyer, visibleWidth)
        flyer.targetX = target.x
        flyer.targetY = target.y
        setTransform(flyer, motionTime(worldId))
      }
      layoutDirty = false
    }
    const observer = new ResizeObserver(() => {
      const rect = scene.getBoundingClientRect()
      if (Math.abs(rect.width - observedWidth) < 0.5 && Math.abs(rect.height - observedHeight) < 0.5) return
      observedWidth = rect.width
      observedHeight = rect.height
      if (pausedRef.current) {
        layoutDirty = true
        return
      }
      applyLayout()
    })
    observer.observe(scene)

    const stopLoop = () => {
      if (frame) cancelAnimationFrame(frame)
      frame = 0
      running = false
      lastTime = 0
    }
    const startLoop = () => {
      if (running || pausedRef.current || disposed) return
      const rect = scene.getBoundingClientRect()
      if (layoutDirty || Math.abs(rect.width - observedWidth) >= 0.5 || Math.abs(rect.height - observedHeight) >= 0.5) {
        applyLayout()
      }
      running = true
      lastTime = 0
      frame = requestAnimationFrame(tick)
    }
    loopRef.current = { pause: stopLoop, resume: startLoop }
    if (!pausedRef.current) startLoop()

    return () => {
      disposed = true
      stopLoop()
      observer.disconnect()
      loopRef.current = null
      for (const flyer of flyers) {
        const state = { ...flyer } as Partial<Flyer>
        delete state.element
        delete state.body
        delete state.wings
        savedFlyers.set(flyer.id, state as FlyerState)
      }
    }
  }, [creationKey, geometry, layerRef, sceneRef, onActorExited, viewHeight, viewWidth, worldId])

  useLayoutEffect(() => {
    if (paused) loopRef.current?.pause()
    else loopRef.current?.resume()
  }, [paused])
}
