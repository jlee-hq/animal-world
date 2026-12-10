import { useLayoutEffect, useRef, type RefObject } from 'react'
import { motionTime, LEG_SWING, MOTION_PACE } from './motion'
import type { GroundGeometry } from './worlds'
import type { AnimalId, WorldId } from './animalSpecs'
import { getAnimal } from './animals'

const DINO_WIDTH = 230
const DINO_HEIGHT = 130
const IMAGE_WIDTH = 768
const IMAGE_HEIGHT = 512
const BASE_GROUND_SCALE = 0.8
const PHONE_SCALE = 0.8
const OCEAN_GROUND_DEPTH_SCALE = 0.81
const OCEAN_NARROW_SCALE = 0.49
const PREFERRED_GAP = 0.92
const CRAB_STEP_LENGTH = 38
const CRAB_LEG_SWING = 14
const OCTOPUS_STEP_LENGTH = 48
type Position = { x: number; y: number }
type Bounds = { left: number; right: number }
type IdlePartPattern = 'tailSwish' | 'headBump' | 'stretch'
type IdlePartBand = {
  element: SVGGElement
  fraction: number
}
type IdlePart = {
  element: SVGGElement
  bands: IdlePartBand[]
  pivot: [number, number]
  amplitude: number
  period: number
  pattern: IdlePartPattern
}
type Wanderer = {
  id: string
  element: SVGGElement
  body: SVGGElement | null
  head: SVGGElement | null
  headRoar: SVGGElement | null
  legs: Map<string, SVGGElement>
  idleParts: Map<string, IdlePart>
  x: number
  y: number
  targetX: number
  targetY: number
  speed: number
  mode: 'walk' | 'pause'
  pauseUntil: number
  facing: number
  pendingFacing: number
  pendingFacingDistance: number
  walkPhase: number
  legAngle: number
  active: boolean
  created: boolean
  entranceStarted: boolean
  entering: boolean
  leaving: boolean
  hidden: boolean
  exitDirection: number
  exitNotified: boolean
  startX: number
  startY: number
  speciesScale: number
  speedScale: number
  biped: boolean
  legAmplitude: number
  gaitRate: number
  canMirror: boolean
  legLength: number
  roarOpacity: number
  actionStart: number | null
  actionStartedAt: number | null
  actionElapsed: number
  actionNext: number
  actionResumeWalk: boolean
  actionCount: number
}

type WandererState = Omit<Wanderer, 'element' | 'body' | 'head' | 'headRoar' | 'legs' | 'idleParts'>
const savedWanderers = new Map<string, WandererState>()

function randomBetween(min: number, max: number) {
  return min + Math.random() * Math.max(0, max - min)
}

function setAttributeIfChanged(element: Element, name: string, value: string) {
  if (element.getAttribute(name) !== value) element.setAttribute(name, value)
}

export function useWanderers(
  sceneRef: RefObject<HTMLDivElement | null>,
  layerRef: RefObject<SVGGElement | null>,
  creationKey: string,
  paused: boolean,
  onActorExited: (id: string) => void,
  geometry: GroundGeometry,
  viewWidth: number,
  viewHeight: number,
  worldId: WorldId,
) {
  const pausedRef = useRef(paused)
  const loopRef = useRef<{ pause: () => void; resume: () => void } | null>(null)

  useLayoutEffect(() => {
    pausedRef.current = paused
  }, [paused])

  useLayoutEffect(() => {
    const scene = sceneRef.current
    const layer = layerRef.current
    if (!scene || !layer) return

    const visibleBounds = () => {
      const { width, height } = scene.getBoundingClientRect()
      const visibleWidth = Math.min(viewWidth, (viewHeight * width) / Math.max(1, height))
      return {
        left: geometry.horizontalInset,
        right: visibleWidth - geometry.horizontalInset,
        visibleWidth,
      }
    }

    const bounds = visibleBounds()
    let visibleWidth = bounds.visibleWidth
    const speciesScale = (id: string) => getAnimal(id as AnimalId).scale
    const speciesSpeed = (id: string) => getAnimal(id as AnimalId).walkSpeed
    const isBiped = (id: string) => getAnimal(id as AnimalId).biped
    const speciesLegAmplitude = (id: string) => {
      const animal = getAnimal(id as AnimalId)
      return animal.legAmplitude ?? (animal.id === 'brachiosaurus' ? 9 : animal.biped ? 14 : 12)
    }
    const speciesLegRate = (id: string) => getAnimal(id as AnimalId).legRate ?? 1
    const scaleFor = (y: number, size = 1) => {
      if (worldId === 'ocean') {
        return BASE_GROUND_SCALE * OCEAN_GROUND_DEPTH_SCALE * (visibleWidth < 600 ? OCEAN_NARROW_SCALE : 1) * size
      }
      const depth = Math.max(0, Math.min(1, (y - geometry.top) / (geometry.bottom - geometry.top)))
      return BASE_GROUND_SCALE * (0.62 + depth * 0.38) * (visibleWidth < 600 ? PHONE_SCALE : 1) * size
    }
    const scaledWidth = (y: number, size = 1) => DINO_WIDTH * scaleFor(y, size)
    const preferredGap = (aY: number, bY: number, aScale = 1, bScale = 1) =>
      PREFERRED_GAP * (scaledWidth(aY, aScale) + scaledWidth(bY, bScale)) / 2
    const safeX = (y: number, currentBounds: Bounds, size = 1) => {
      const halfWidth = scaledWidth(y, size) / 2
      let left = currentBounds.left + halfWidth
      let right = currentBounds.right - halfWidth
      for (const block of geometry.leftBlocks) {
        if ((block.side === 'above' && y < block.y) || (block.side === 'below' && y > block.y)) {
          left = Math.max(left, block.x + halfWidth)
        }
      }
      for (const block of geometry.rightBlocks) {
        if ((block.side === 'above' && y < block.y) || (block.side === 'below' && y > block.y)) {
          right = Math.min(right, block.x - halfWidth)
        }
      }
      if (left > right) left = right = (left + right) / 2
      return { left, right }
    }

    const elements = Array.from(layer.querySelectorAll<SVGGElement>(':scope > .dino-instance'))
    const presentIds = new Set(elements.map((element) => element.dataset.dinoId).filter((id): id is string => Boolean(id)))
    for (const id of savedWanderers.keys()) if (!presentIds.has(id)) savedWanderers.delete(id)
    const ambientElements = elements.filter((element) => element.dataset.created !== 'true')
    const restoredIds = new Set<string>()
    const wanderers: Wanderer[] = elements.map((element, index) => {
      const id = element.dataset.dinoId ?? `dino-${index}`
      const startX = Number(element.dataset.startX) || geometry.defaultStartX
      const startY = Number(element.dataset.startY) || geometry.defaultStartY
      const animalId = element.dataset.animalId ?? 'triceratops'
      const size = speciesScale(animalId)
      const { left, right } = safeX(startY, bounds, size)
      const now = motionTime(worldId)
      const created = element.dataset.created === 'true'
      const start = { x: Math.min(right, Math.max(left, startX)), y: startY }
      const body = element.querySelector<SVGGElement>('[data-body-bob]')
      const head = element.querySelector<SVGGElement>('[data-part-id="head"]')
      const headRoar = element.querySelector<SVGGElement>('[data-part-id="headRoar"]')
      const legs = new Map(
        Array.from(element.querySelectorAll<SVGGElement>('[data-walk-part]')).map((leg) => [
          leg.dataset.walkPart ?? '',
          leg,
        ]),
      )
      const idleParts = new Map<string, IdlePart>()
      for (const part of element.querySelectorAll<SVGGElement>('[data-idle-part="true"]')) {
        const bands = Array.from(part.querySelectorAll<SVGGElement>('[data-bend-band]')).map((band) => ({
          element: band,
          fraction: Number(band.dataset.bendFraction) || 1,
        }))
        idleParts.set(part.dataset.partId ?? '', {
          element: part,
          bands: bands.length ? bands : [{ element: part, fraction: 1 }],
          pivot: (part.dataset.pivot?.split(',').map(Number) ?? [0, 0]) as [number, number],
          amplitude: Number(part.dataset.idleAmplitude) || 0,
          period: Number(part.dataset.idlePeriod) || 1,
          pattern: part.dataset.idlePattern === 'stretch' || part.dataset.idlePattern === 'headBump'
            ? part.dataset.idlePattern
            : 'tailSwish',
        })
      }
      const pivotYs = [...legs.values()].map((leg) => Number(leg.dataset.pivot?.split(',')[1]) || 350)
      let averagePivotY = 0
      for (const pivotY of pivotYs) averagePivotY += pivotY
      if (pivotYs.length) averagePivotY /= pivotYs.length
      const saved = savedWanderers.get(id)
      if (saved) {
        restoredIds.add(id)
        return {
          ...saved,
          element,
          body,
          head,
          headRoar,
          legs,
          idleParts,
          active: element.dataset.active === 'true',
          created,
          leaving: element.dataset.leaving === 'true',
          hidden: element.dataset.hidden === 'true',
          exitNotified: false,
          mode: element.dataset.leaving === 'true' ? 'walk' : saved.mode,
          roarOpacity: element.dataset.leaving === 'true' ? 0 : saved.roarOpacity,
          actionStart: element.dataset.leaving === 'true' ? null : saved.actionStart ?? null,
          actionStartedAt: saved.actionStartedAt ?? null,
          actionElapsed: element.dataset.leaving === 'true' ? 0 : saved.actionElapsed ?? 0,
          actionNext: saved.actionNext ?? (animalId === 'trex' ? randomBetween(12, 20) : idleParts.size ? randomBetween(3, 20) : Number.POSITIVE_INFINITY),
          actionResumeWalk: element.dataset.leaving === 'true' ? false : saved.actionResumeWalk ?? false,
          actionCount: saved.actionCount ?? 0,
          startX,
          startY,
        }
      }
      const initialActionDelay = animalId === 'trex'
        ? randomBetween(12, 20)
        : idleParts.size ? randomBetween(3, 20) : Number.POSITIVE_INFINITY
      return {
        id,
        element,
        body,
        head,
        headRoar,
        legs,
        idleParts,
        x: start.x,
        y: startY,
        targetX: start.x,
        targetY: startY,
        speed: randomBetween(25, 45) * speciesSpeed(animalId),
        mode: 'pause',
        pauseUntil: created ? Number.POSITIVE_INFINITY : now + randomBetween(0.3, 1.2) + index * 0.08,
        facing: 1,
        pendingFacing: 0,
        pendingFacingDistance: 0,
        walkPhase: Math.random() * Math.PI * 2,
        legAngle: 0,
        active: element.dataset.active === 'true',
        created,
        entranceStarted: !created,
        entering: false,
        leaving: element.dataset.leaving === 'true',
        hidden: element.dataset.hidden === 'true',
        exitDirection: 0,
        exitNotified: false,
        startX,
        startY,
        speciesScale: size,
        speedScale: speciesSpeed(animalId),
        biped: isBiped(animalId),
        legAmplitude: speciesLegAmplitude(animalId),
        gaitRate: speciesLegRate(animalId),
        canMirror: getAnimal(animalId as AnimalId).canMirror !== false,
        legLength: pivotYs.length ? IMAGE_HEIGHT - averagePivotY : 150,
        roarOpacity: 0,
        actionStart: null,
        actionStartedAt: null,
        actionElapsed: 0,
        actionNext: initialActionDelay,
        actionResumeWalk: false,
        actionCount: 0,
      }
    })

    const distanceScore = (x: number, y: number, size: number, otherX: number, otherY: number, otherSize: number) => {
      const dx = Math.abs(x - otherX)
      const dy = Math.abs(y - otherY)
      if (dy <= geometry.laneTolerance) {
        const gap = preferredGap(y, otherY, size, otherSize)
        return dx < gap ? -500 - (gap - dx) * 10 : Math.min(dx - gap, 120) * 0.08
      }
      return Math.min(Math.hypot(dx, dy), 180) * 0.02
    }

    const scorePosition = (wanderer: Wanderer, position: Position) => {
      let score = 0
      for (const other of wanderers) {
        if (other === wanderer || other.leaving || other.hidden) continue
        score += distanceScore(position.x, position.y, wanderer.speciesScale, other.x, other.y, other.speciesScale)
          + distanceScore(position.x, position.y, wanderer.speciesScale, other.targetX, other.targetY, other.speciesScale)
      }
      return score
    }

    const pickPosition = (
      wanderer: Wanderer,
      currentBounds: Bounds & { visibleWidth: number },
    ): Position => {
      let best = { x: wanderer.x, y: wanderer.y }
      let bestScore = -Infinity
      const yRange = geometry.bottom - geometry.targetBottomInset - (geometry.top + geometry.targetTopInset)
      const phoneLanes = [...geometry.phoneLaneOffsets.map((offset) => geometry.top + offset), geometry.bottom - geometry.phoneBottomOffset]
      for (let attempt = 0; attempt < 12; attempt += 1) {
        const y = visibleWidth < 600
          ? phoneLanes[Math.floor(attempt / 3)] + randomBetween(-0.35, 0.35)
          : geometry.top + geometry.targetTopInset + ((attempt + Math.random()) / 12) * yRange
        const { left, right } = safeX(y, currentBounds, wanderer.speciesScale)
        const candidate = { x: randomBetween(left, right), y }
        const score = scorePosition(wanderer, candidate)
        if (score > bestScore) {
          best = candidate
          bestScore = score
        }
      }
      return best
    }

    const ambientCount = ambientElements.length
    let ambientIndex = 0
    for (const wanderer of wanderers) {
      if (wanderer.created || restoredIds.has(wanderer.id)) continue
      const index = ambientIndex++
      wanderer.y = visibleWidth < 600
        ? geometry.phoneLaneOffsets.map((offset) => geometry.top + offset)[index % 3]
        : index % 2 === 0 ? geometry.top + geometry.desktopLaneOffsets[0] : geometry.bottom + geometry.desktopLaneOffsets[1]
      const { left, right } = safeX(wanderer.y, bounds, wanderer.speciesScale)
      const spacing = ambientCount > 1 ? index / (ambientCount - 1) : 0.5
      wanderer.x = left + spacing * (right - left)
      wanderer.targetX = wanderer.x
      wanderer.targetY = wanderer.y
    }

    for (const wanderer of wanderers) {
      if (!wanderer.created || restoredIds.has(wanderer.id)) continue
      const position = pickPosition(wanderer, bounds)
      wanderer.y = position.y
      wanderer.targetX = position.x
      wanderer.targetY = position.y
      wanderer.x = bounds.visibleWidth + scaledWidth(position.y, wanderer.speciesScale) / 2 + 1
      wanderer.facing = -1
      wanderer.entering = true
      if (['crab', 'octopus'].includes(wanderer.element.dataset.animalId ?? '')) {
        const entrySeconds = 5.5
        wanderer.speed = Math.hypot(wanderer.targetX - wanderer.x, wanderer.targetY - wanderer.y) / (MOTION_PACE * entrySeconds)
      } else {
        wanderer.speed *= 1.3
      }
      wanderer.mode = 'pause'
      wanderer.pauseUntil = Number.POSITIVE_INFINITY
    }

    const setTransform = (wanderer: Wanderer, angle = 0, bob = 0) => {
      const scale = scaleFor(wanderer.y, wanderer.speciesScale)
      const facing = wanderer.canMirror ? wanderer.facing : 1
      const isOctopus = wanderer.element.dataset.animalId === 'octopus'
      const gaitBlend = isOctopus ? Math.max(0, Math.min(1, wanderer.legAngle)) : 0
      const stride = Math.sin(wanderer.walkPhase)
      const waddle = isOctopus ? stride * 5 * gaitBlend : angle
      const squashY = isOctopus ? 1 + (-0.005 + 0.045 * Math.sin(wanderer.walkPhase * 2)) * gaitBlend : 1
      const squashX = isOctopus ? 1 / squashY : 1
      const hop = isOctopus ? -Math.abs(stride) * DINO_HEIGHT * 2 * 0.025 * gaitBlend : 0
      setAttributeIfChanged(
        wanderer.element,
        'transform',
        `translate(${wanderer.x.toFixed(2)} ${wanderer.y.toFixed(2)}) scale(${(facing * scale).toFixed(3)} ${scale.toFixed(3)}) translate(${-DINO_WIDTH / 2} ${-DINO_HEIGHT})`,
      )
      if (wanderer.created) setAttributeIfChanged(wanderer.element, 'data-position-ready', 'true')
      setAttributeIfChanged(wanderer.element, 'data-entering', String(wanderer.entering))
      setAttributeIfChanged(wanderer.element, 'data-wander-mode', wanderer.mode)
      if (wanderer.element.dataset.animalId === 'crab') {
        setAttributeIfChanged(wanderer.element, 'data-crab-step-phase', wanderer.walkPhase.toFixed(3))
        setAttributeIfChanged(wanderer.element, 'data-crab-gait-blend', wanderer.legAngle.toFixed(3))
      } else if (wanderer.element.dataset.animalId === 'octopus') {
        setAttributeIfChanged(wanderer.element, 'data-octopus-step-phase', wanderer.walkPhase.toFixed(3))
        setAttributeIfChanged(wanderer.element, 'data-octopus-gait-blend', wanderer.legAngle.toFixed(3))
        setAttributeIfChanged(wanderer.element, 'data-octopus-waddle-angle', waddle.toFixed(3))
        setAttributeIfChanged(wanderer.element, 'data-octopus-squash-y', squashY.toFixed(4))
        setAttributeIfChanged(wanderer.element, 'data-octopus-hop', hop.toFixed(3))
      }
      const isTrex = wanderer.element.dataset.animalId === 'trex'
      setAttributeIfChanged(wanderer.element, 'data-acting', String(wanderer.actionStart !== null))
      setAttributeIfChanged(wanderer.element, 'data-action-start', wanderer.actionStartedAt?.toFixed(2) ?? '')
      setAttributeIfChanged(wanderer.element, 'data-action-count', String(wanderer.actionCount))
      setAttributeIfChanged(wanderer.element, 'data-roaring', String(isTrex && wanderer.actionStart !== null))
      if (wanderer.body) {
        const bodyTransform = isOctopus
          ? `translate(0 ${hop.toFixed(3)}) translate(${DINO_WIDTH / 2} ${DINO_HEIGHT * 2}) rotate(${waddle.toFixed(3)}) scale(${squashX.toFixed(4)} ${squashY.toFixed(4)}) translate(${-DINO_WIDTH / 2} ${-DINO_HEIGHT * 2})`
          : `translate(0 ${bob.toFixed(2)})`
        setAttributeIfChanged(wanderer.body, 'transform', bodyTransform)
      }
      const animalId = wanderer.element.dataset.animalId
      const isCrab = animalId === 'crab'
      for (const leg of wanderer.legs.values()) {
        const pivot = leg.dataset.pivot?.split(',').map(Number) ?? []
        if (pivot.length !== 2) continue
        const phase = Number(leg.dataset.phase) || 0
        const swing = isCrab
          ? Math.sin(wanderer.walkPhase + phase) * (Number(leg.dataset.motionAmplitude) || CRAB_LEG_SWING) * Math.max(0, wanderer.legAngle)
          : angle * Math.cos(phase)
        const bands = Array.from(leg.querySelectorAll<SVGGElement>('[data-bend-band]'))
        if (bands.length) {
          for (const band of bands) {
            const fraction = Number(band.dataset.bendFraction) || 1
            setAttributeIfChanged(band, 'transform', `rotate(${(swing * fraction).toFixed(2)} ${pivot[0]} ${pivot[1]})`)
          }
        } else setAttributeIfChanged(leg, 'transform', `rotate(${swing.toFixed(2)} ${pivot[0]} ${pivot[1]})`)
      }
      if (wanderer.head) setAttributeIfChanged(wanderer.head, 'opacity', (1 - wanderer.roarOpacity).toFixed(3))
      if (wanderer.headRoar) setAttributeIfChanged(wanderer.headRoar, 'opacity', wanderer.roarOpacity.toFixed(3))
      setAttributeIfChanged(wanderer.element, 'data-roar-opacity', wanderer.roarOpacity.toFixed(3))
    }
    const advanceDistanceGait = (wanderer: Wanderer, distance: number, dt: number) => {
      const isCrab = wanderer.element.dataset.animalId === 'crab'
      const isOctopus = wanderer.element.dataset.animalId === 'octopus'
      if (!isCrab && !isOctopus) return
      if (distance > 0) {
        wanderer.walkPhase += distance * Math.PI * 2 / (isCrab ? CRAB_STEP_LENGTH : OCTOPUS_STEP_LENGTH)
        wanderer.legAngle = Math.min(1, wanderer.legAngle + dt * 8)
      } else {
        wanderer.legAngle = Math.max(0, wanderer.legAngle - dt * 2)
      }
    }
    const updateIdleParts = (wanderer: Wanderer, elapsed: number | null) => {
      if (!wanderer.idleParts) return
      for (const part of wanderer.idleParts.values()) {
        let angle = 0
        if (elapsed !== null) {
          if (part.pattern === 'tailSwish') {
            angle = part.amplitude
              * Math.sin((Math.PI * 2 * elapsed) / 1.2)
              * Math.sin((Math.PI * elapsed) / 2.4)
          } else if (part.pattern === 'headBump') {
            const buttTime = elapsed < 0.6 ? elapsed : elapsed >= 0.8 && elapsed < 1.4 ? elapsed - 0.8 : null
            if (buttTime !== null && buttTime < 0.2) {
              angle = part.amplitude * (1 - ((0.2 - buttTime) / 0.2) ** 3)
            } else if (buttTime !== null) {
              const progress = (buttTime - 0.2) / 0.4
              angle = part.amplitude * (1 - progress * progress * (3 - 2 * progress))
            }
          } else {
            const ease = (value: number) => value * value * (3 - 2 * value)
            if (elapsed < 1.2) angle = -part.amplitude * ease(elapsed / 1.2)
            else if (elapsed < 2.2) angle = -part.amplitude
            else if (elapsed < 3.4) angle = -part.amplitude * (1 - ease((elapsed - 2.2) / 1.2))
          }
        }
        for (const band of part.bands) {
          const bandAngle = angle * band.fraction
          setAttributeIfChanged(band.element, 'transform', `rotate(${bandAngle.toFixed(2)} ${part.pivot[0]} ${part.pivot[1]})`)
        }
      }
    }

    const spreadOnPhone = (currentBounds: Bounds & { visibleWidth: number }) => {
      if (currentBounds.visibleWidth >= 600) return
      const lanes = [...geometry.phoneLaneOffsets.map((offset) => geometry.top + offset), geometry.bottom - geometry.phoneBottomOffset]
      const groups = new Map<number, Wanderer[]>()
      wanderers.filter((wanderer) => !wanderer.entering && !wanderer.leaving && !wanderer.hidden).forEach((wanderer, index) => {
        const y = lanes[index % lanes.length]
        const group = groups.get(y) ?? []
        group.push(wanderer)
        groups.set(y, group)
      })
      for (const [y, group] of groups) {
        group.forEach((wanderer, index) => {
          const { left, right } = safeX(y, currentBounds, wanderer.speciesScale)
          wanderer.x = left + ((index + 1) / (group.length + 1)) * (right - left)
          wanderer.y = y
          wanderer.targetX = wanderer.x
          wanderer.targetY = y
          wanderer.mode = 'pause'
          wanderer.pauseUntil = motionTime(worldId) + 1
        })
      }
    }

    const sortByDepth = () => {
      const sorted = [...wanderers].sort((a, b) => a.y - b.y)
      const current = Array.from(layer.children)
      if (current.some((element, index) => element !== sorted[index]?.element)) {
        for (const actor of sorted) layer.appendChild(actor.element)
      }
    }

    const chooseTarget = (wanderer: Wanderer, currentBounds: Bounds & { visibleWidth: number }) => {
      const position = pickPosition(wanderer, currentBounds)
      wanderer.targetX = position.x
      wanderer.targetY = position.y
    }
    const updateFacingDuringWalk = (wanderer: Wanderer, direction: number, horizontalDistance: number) => {
      if (!direction || horizontalDistance <= 0) return
      if (direction === wanderer.facing) {
        wanderer.pendingFacing = 0
        wanderer.pendingFacingDistance = 0
        return
      }
      if (direction !== wanderer.pendingFacing) {
        wanderer.pendingFacing = direction
        wanderer.pendingFacingDistance = 0
      }
      wanderer.pendingFacingDistance += horizontalDistance
      if (wanderer.pendingFacingDistance >= 8) {
        wanderer.facing = direction
        wanderer.pendingFacing = 0
        wanderer.pendingFacingDistance = 0
      }
    }
    const hasNearbyNeighbor = (wanderer: Wanderer) => wanderers.some((other) =>
      other !== wanderer
      && !other.leaving
      && !other.hidden
      && Math.abs(wanderer.y - other.y) <= geometry.laneTolerance
      && Math.abs(wanderer.x - other.x) < preferredGap(wanderer.y, other.y, wanderer.speciesScale, other.speciesScale),
    )

    if (wanderers.some((wanderer) => !wanderer.created && !restoredIds.has(wanderer.id))) spreadOnPhone(bounds)
    for (const wanderer of wanderers) {
      setTransform(wanderer)
      updateIdleParts(wanderer, null)
    }

    let previousTime = 0
    let previousMotionTime = 0
    let frame = 0
    let running = false
    let disposed = false
    let layoutDirty = false
    let previousOrder = ''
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
      const dt = previousTime ? Math.min(0.06, (timestamp - previousTime) / 1000) : 0
      previousTime = timestamp
      const motionDelta = previousMotionTime ? Math.max(0, now - previousMotionTime) : 0
      previousMotionTime = now
      const currentBounds = visibleBounds()
      visibleWidth = currentBounds.visibleWidth

      for (const wanderer of wanderers) {
        if (wanderer.leaving) {
          if (!wanderer.exitDirection) {
            wanderer.exitDirection = wanderer.x < visibleWidth / 2 ? -1 : 1
            wanderer.targetX = wanderer.exitDirection < 0
              ? -scaledWidth(wanderer.y, wanderer.speciesScale) / 2 - 2
              : visibleWidth + scaledWidth(wanderer.y, wanderer.speciesScale) / 2 + 2
            wanderer.targetY = wanderer.y
            wanderer.speed *= 1.3
            wanderer.entering = false
            wanderer.entranceStarted = true
            wanderer.mode = 'walk'
            wanderer.actionStart = null
            wanderer.actionElapsed = 0
            wanderer.actionResumeWalk = false
            wanderer.roarOpacity = 0
          }
          updateIdleParts(wanderer, null)
          const direction = wanderer.exitDirection
          const step = wanderer.speed * MOTION_PACE * dt
          wanderer.x += direction * step
          updateFacingDuringWalk(wanderer, direction, step)
          if (['crab', 'octopus'].includes(wanderer.element.dataset.animalId ?? '')) advanceDistanceGait(wanderer, step, dt)
          else {
            const legLength = Math.max(1, wanderer.legLength * DINO_WIDTH / IMAGE_WIDTH * scaleFor(wanderer.y, wanderer.speciesScale))
            wanderer.walkPhase += dt * wanderer.speed * MOTION_PACE / legLength * 3.45 * wanderer.gaitRate
            wanderer.legAngle = Math.sin(wanderer.walkPhase) * wanderer.legAmplitude * LEG_SWING
          }
          const bob = ['crab', 'octopus'].includes(wanderer.element.dataset.animalId ?? '')
            ? -Math.abs(Math.sin(wanderer.walkPhase * 2)) * 1.5 * wanderer.legAngle
            : -Math.abs(wanderer.legAngle / wanderer.legAmplitude) * 3 * (wanderer.biped ? 1.4 : 1)
          setTransform(wanderer, wanderer.legAngle, bob)
          const halfWidth = scaledWidth(wanderer.y, wanderer.speciesScale) / 2
          if (!wanderer.exitNotified && (wanderer.x < -halfWidth || wanderer.x > visibleWidth + halfWidth)) {
            wanderer.exitNotified = true
            onActorExited(wanderer.id)
          }
          continue
        }
        if (wanderer.created && !wanderer.entranceStarted) {
          if (wanderer.element.dataset.positionReady === 'true' && wanderer.element.dataset.entranceReady === 'true') {
            wanderer.entranceStarted = true
            wanderer.mode = 'walk'
          }
          updateIdleParts(wanderer, null)
          setTransform(wanderer)
          continue
        }
        if (wanderer.entering) {
          updateIdleParts(wanderer, null)
          const dx = wanderer.targetX - wanderer.x
          const dy = wanderer.targetY - wanderer.y
          const distance = Math.hypot(dx, dy)
          const step = wanderer.speed * MOTION_PACE * dt
          const walked = Math.min(distance, step)
          if (distance < 1.2 || step >= distance) {
            wanderer.x = wanderer.targetX
            wanderer.y = wanderer.targetY
            wanderer.entering = false
            wanderer.speed /= 1.3
            wanderer.mode = 'pause'
            wanderer.pauseUntil = now + 1
          } else {
            wanderer.x += dx / distance * step
            wanderer.y += dy / distance * step
          }
          if (['crab', 'octopus'].includes(wanderer.element.dataset.animalId ?? '')) advanceDistanceGait(wanderer, walked, dt)
          else {
            const legLength = Math.max(1, wanderer.legLength * DINO_WIDTH / IMAGE_WIDTH * scaleFor(wanderer.y, wanderer.speciesScale))
            wanderer.walkPhase += dt * wanderer.speed * MOTION_PACE / legLength * 3.45
            wanderer.legAngle = Math.sin(wanderer.walkPhase) * wanderer.legAmplitude * LEG_SWING
          }
          const bob = ['crab', 'octopus'].includes(wanderer.element.dataset.animalId ?? '')
            ? -Math.abs(Math.sin(wanderer.walkPhase * 2)) * 1.5 * wanderer.legAngle
            : -Math.abs(wanderer.legAngle / wanderer.legAmplitude) * 3 * (wanderer.biped ? 1.4 : 1)
          setTransform(wanderer, wanderer.legAngle, bob)
          continue
        }
        if (!wanderer.active) {
          if (['crab', 'octopus'].includes(wanderer.element.dataset.animalId ?? '')) {
            advanceDistanceGait(wanderer, 0, dt)
            setTransform(wanderer, wanderer.legAngle, 0)
          }
          updateIdleParts(wanderer, null)
          continue
        }
        const createdPaused = wanderer.created && now < wanderer.pauseUntil
        const isTrex = wanderer.element.dataset.animalId === 'trex'
        const idlePattern = wanderer.idleParts.values().next().value?.pattern
        const actionDuration = isTrex ? 1.21
          : idlePattern === 'tailSwish' ? 2.4
            : idlePattern === 'headBump' ? 1.4
              : idlePattern === 'stretch' ? 3.4 : 0
        const actionEligible = !wanderer.entering && !wanderer.leaving && !wanderer.hidden
        let actionEnded = false
        if (actionDuration && actionEligible && wanderer.actionStart === null) {
          wanderer.actionNext -= motionDelta
          if (wanderer.actionNext <= 0) {
            wanderer.actionResumeWalk = wanderer.mode === 'walk'
            wanderer.actionStart = now
            wanderer.actionStartedAt = now
            wanderer.actionElapsed = 0
            wanderer.actionCount += 1
            wanderer.mode = 'pause'
          }
        } else if (actionDuration && actionEligible && wanderer.actionStart !== null) {
          wanderer.actionElapsed += motionDelta
          if (wanderer.actionElapsed >= actionDuration) {
            wanderer.actionStart = null
            wanderer.actionElapsed = 0
            actionEnded = true
            wanderer.actionNext = isTrex ? randomBetween(10.8, 18.7) : randomBetween(15, 20)
            if (isTrex) wanderer.walkPhase = Math.round(wanderer.walkPhase / Math.PI) * Math.PI
            if (wanderer.actionResumeWalk) wanderer.mode = 'walk'
            wanderer.actionResumeWalk = false
          }
        }
        const actionActive = wanderer.actionStart !== null
        const acting = actionActive || actionEnded
        updateIdleParts(wanderer, !isTrex && actionActive ? wanderer.actionElapsed : null)
        if (isTrex) {
          if (!actionActive) wanderer.roarOpacity = 0
          else if (wanderer.actionElapsed < 0.09) wanderer.roarOpacity = wanderer.actionElapsed / 0.09
          else if (wanderer.actionElapsed < 1.09) wanderer.roarOpacity = 1
          else wanderer.roarOpacity = 1 - (wanderer.actionElapsed - 1.09) / 0.12
        } else {
          wanderer.roarOpacity = 0
        }
        if (!acting && !createdPaused && wanderer.mode === 'pause' && hasNearbyNeighbor(wanderer)) {
          chooseTarget(wanderer, currentBounds)
          wanderer.mode = 'walk'
          wanderer.speed = Math.min(wanderer.speed, 38 * wanderer.speedScale)
        }
        const { left, right } = safeX(wanderer.y, currentBounds, wanderer.speciesScale)
        if (!acting && !createdPaused && (wanderer.x < left || wanderer.x > right)) {
          wanderer.x = Math.min(right, Math.max(left, wanderer.x))
          chooseTarget(wanderer, currentBounds)
        }

        let walking = false
        let walkedDistance = 0
        if (!acting && !createdPaused && wanderer.mode === 'pause' && now >= wanderer.pauseUntil) {
          chooseTarget(wanderer, currentBounds)
          wanderer.mode = 'walk'
        }
        if (!acting && !createdPaused && wanderer.mode === 'walk') {
          const dx = wanderer.targetX - wanderer.x
          const dy = wanderer.targetY - wanderer.y
          const distance = Math.hypot(dx, dy)
          if (distance < 1.2) {
            wanderer.pauseUntil = now + randomBetween(1.2, 3.5) / MOTION_PACE
            wanderer.mode = 'pause'
          } else {
            const step = Math.min(distance, wanderer.speed * MOTION_PACE * dt)
            const nextX = wanderer.x + (dx / distance) * step
            const nextY = wanderer.y + (dy / distance) * step
            const direction = Math.sign(dx)
            const blocked = wanderers.some((other) => {
              if (other === wanderer || other.leaving || other.hidden) return false
              const currentLane = Math.abs(wanderer.y - other.y) <= geometry.laneTolerance
              const nextLane = Math.abs(nextY - other.y) <= geometry.laneTolerance
              if (!nextLane) return false
              const gap = preferredGap(nextY, other.y, wanderer.speciesScale, other.speciesScale)
              const nextGap = Math.abs(nextX - other.x)
              if (nextGap >= gap) return false
              if (!currentLane) return true
              return nextGap < Math.abs(wanderer.x - other.x) && direction !== 0
            })
            if (blocked) {
              chooseTarget(wanderer, currentBounds)
              wanderer.mode = 'pause'
              wanderer.pauseUntil = now + randomBetween(0.4, 0.9)
            } else {
              walking = true
              walkedDistance = step
              updateFacingDuringWalk(wanderer, direction, Math.abs(dx / distance * step))
              wanderer.x = nextX
              wanderer.y = nextY
            }
          }
        }

        const amplitude = wanderer.legAmplitude
        let roarBob = 0
        if (isTrex && actionActive && wanderer.actionElapsed >= 0.09 && wanderer.actionElapsed < 1.09) roarBob = -2
        if (walking) {
          if (['crab', 'octopus'].includes(wanderer.element.dataset.animalId ?? '')) advanceDistanceGait(wanderer, walkedDistance, dt)
          else {
            const legLength = Math.max(1, wanderer.legLength * DINO_WIDTH / IMAGE_WIDTH * scaleFor(wanderer.y, wanderer.speciesScale))
            wanderer.walkPhase += dt * wanderer.speed * MOTION_PACE / legLength * 3.45
            wanderer.legAngle = Math.sin(wanderer.walkPhase) * amplitude * LEG_SWING
          }
        } else if (['crab', 'octopus'].includes(wanderer.element.dataset.animalId ?? '')) advanceDistanceGait(wanderer, 0, dt)
        else wanderer.legAngle += (0 - wanderer.legAngle) * Math.min(1, dt * 8)
        const bob = ['crab', 'octopus'].includes(wanderer.element.dataset.animalId ?? '')
          ? -Math.abs(Math.sin(wanderer.walkPhase * 2)) * 1.5 * wanderer.legAngle
          : -Math.abs(wanderer.legAngle / amplitude) * 3 * (wanderer.biped ? 1.4 : 1)
        setTransform(wanderer, wanderer.legAngle, bob + roarBob)
      }

      for (let i = 0; i < wanderers.length; i += 1) for (let j = i + 1; j < wanderers.length; j += 1) {
        const a = wanderers[i], b = wanderers[j]
        if (a.leaving || a.hidden || b.leaving || b.hidden) continue
        if (Math.abs(a.y - b.y) > geometry.laneTolerance) continue
        const gap = preferredGap(a.y, b.y, a.speciesScale, b.speciesScale)
        if (Math.abs(a.x - b.x) >= gap) continue
        const candidates = [a, b].filter((actor) => actor.active && !actor.entering && !actor.leaving && !actor.hidden && actor.actionStart === null)
          .map((actor) => {
            const other = actor === a ? b : a
            const direction = actor.x >= other.x ? 1 : -1
            const safe = safeX(actor.y, currentBounds, actor.speciesScale)
            return { actor, other, direction, safe, space: direction > 0 ? safe.right - actor.x : actor.x - safe.left }
          })
          .sort((x, y) => y.space - x.space)
        for (const choice of candidates) {
          if (choice.space <= 1) continue
          const targetX = Math.max(choice.safe.left, Math.min(choice.safe.right, choice.other.x + choice.direction * (gap + 6)))
          const targetDistance = Math.abs(targetX - choice.other.x)
          const separation = Math.abs(choice.actor.x - choice.other.x)
          const step = Math.min(gap - separation + 1, choice.space, 38 * MOTION_PACE * dt)
          if (step <= 0) break
          choice.actor.x += choice.direction * step
          if (targetDistance >= gap) {
            choice.actor.targetX = targetX
            choice.actor.targetY = choice.actor.y
          } else chooseTarget(choice.actor, currentBounds)
          choice.actor.mode = 'walk'
          choice.actor.speed = Math.max(choice.actor.speed, 38 * choice.actor.speedScale)
          if (['crab', 'octopus'].includes(choice.actor.element.dataset.animalId ?? '')) {
            advanceDistanceGait(choice.actor, step, dt)
            setTransform(choice.actor, choice.actor.legAngle, -Math.abs(Math.sin(choice.actor.walkPhase * 2)) * 1.5 * choice.actor.legAngle)
          } else {
            const legLength = Math.max(1, choice.actor.legLength * DINO_WIDTH / IMAGE_WIDTH * scaleFor(choice.actor.y, choice.actor.speciesScale))
            choice.actor.walkPhase += dt * choice.actor.speed * MOTION_PACE / legLength * 3.45 * choice.actor.gaitRate
            const amplitude = choice.actor.legAmplitude
            choice.actor.legAngle = Math.sin(choice.actor.walkPhase) * amplitude * LEG_SWING
            setTransform(choice.actor, choice.actor.legAngle, -Math.abs(choice.actor.legAngle / amplitude) * 3 * (choice.actor.biped ? 1.4 : 1))
          }
          break
        }
      }

      const order = [...wanderers]
        .sort((a, b) => a.y - b.y)
        .map((wanderer) => wanderer.element.dataset.dinoId)
        .join('|')
      if (order !== previousOrder) {
        sortByDepth()
        previousOrder = order
      }
      if (pausedRef.current || disposed) stopLoop()
      else frame = requestAnimationFrame(tick)
    }

    const applyLayout = () => {
      const rect = scene.getBoundingClientRect()
      observedWidth = rect.width
      observedHeight = rect.height
      const currentBounds = visibleBounds()
      visibleWidth = currentBounds.visibleWidth
      spreadOnPhone(currentBounds)
      for (const wanderer of wanderers) {
        if (wanderer.leaving) {
          setTransform(wanderer)
          continue
        }
        if (wanderer.entering) {
          setTransform(wanderer)
          continue
        }
        const { left, right } = safeX(wanderer.y, currentBounds, wanderer.speciesScale)
        wanderer.x = Math.min(right, Math.max(left, wanderer.x))
        if (wanderer.active) chooseTarget(wanderer, currentBounds)
        setTransform(wanderer)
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
      previousTime = 0
    }
    const startLoop = () => {
      if (running || pausedRef.current || disposed) return
      const rect = scene.getBoundingClientRect()
      if (layoutDirty || Math.abs(rect.width - observedWidth) >= 0.5 || Math.abs(rect.height - observedHeight) >= 0.5) {
        applyLayout()
      }
      running = true
      previousTime = 0
      frame = requestAnimationFrame(tick)
    }
    loopRef.current = { pause: stopLoop, resume: startLoop }
    if (!pausedRef.current) startLoop()

    return () => {
      disposed = true
      stopLoop()
      observer.disconnect()
      loopRef.current = null
      for (const wanderer of wanderers) {
        const state = { ...wanderer } as Partial<Wanderer>
        delete state.element
        delete state.body
        delete state.legs
        delete state.head
        delete state.headRoar
        delete state.idleParts
        savedWanderers.set(wanderer.id, state as WandererState)
      }
    }
  }, [creationKey, geometry, layerRef, sceneRef, onActorExited, viewHeight, viewWidth, worldId])

  useLayoutEffect(() => {
    if (paused) loopRef.current?.pause()
    else loopRef.current?.resume()
  }, [paused])
}
