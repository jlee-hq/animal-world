import { useLayoutEffect, type RefObject } from 'react'

const VIEW_WIDTH = 1000
const VIEW_HEIGHT = 560
const MIN_GROUND = 400
const MAX_GROUND = 520
const DINO_WIDTH = 230
const DINO_HEIGHT = 130
const BASE_GROUND_SCALE = 0.8
const PHONE_SCALE = 0.8
const PREFERRED_GAP = 0.92
const LANE_TOLERANCE = 60
type Position = { x: number; y: number }
type Bounds = { left: number; right: number }
type Wanderer = {
  element: SVGGElement
  body: SVGGElement | null
  legs: Map<string, SVGGElement>
  x: number
  y: number
  targetX: number
  targetY: number
  speed: number
  mode: 'walk' | 'pause'
  pauseUntil: number
  facing: number
  entering: boolean
  walkIn: boolean
  walkPhase: number
  legAngle: number
  active: boolean
  startX: number
  startY: number
  speciesScale: number
  speedScale: number
  biped: boolean
  legAmplitude: number
  legLength: number
}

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
) {
  useLayoutEffect(() => {
    const scene = sceneRef.current
    const layer = layerRef.current
    if (!scene || !layer) return

    const visibleBounds = () => {
      const { width, height } = scene.getBoundingClientRect()
      const visibleWidth = Math.min(VIEW_WIDTH, (VIEW_HEIGHT * width) / Math.max(1, height))
      return {
        left: 40,
        right: visibleWidth - 40,
        visibleWidth,
      }
    }

    const bounds = visibleBounds()
    let visibleWidth = bounds.visibleWidth
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const visibleEdges = (currentBounds: Bounds & { visibleWidth: number }) => ({
      left: 0,
      right: currentBounds.visibleWidth,
    })
    const speciesScale = (id: string) => ({ brachiosaurus: 1.15, velociraptor: 0.72, trex: 1 }[id] ?? 1)
    const speciesSpeed = (id: string) => ({ brachiosaurus: 0.8, velociraptor: 1.4 }[id] ?? 1)
    const isBiped = (id: string) => id === 'velociraptor' || id === 'trex'
    const speciesLegAmplitude = (id: string) => id === 'brachiosaurus' ? 9 : isBiped(id) ? 14 : 12
    const scaleFor = (y: number, size = 1) => {
      const depth = Math.max(0, Math.min(1, (y - MIN_GROUND) / (MAX_GROUND - MIN_GROUND)))
      return BASE_GROUND_SCALE * (0.62 + depth * 0.38) * (visibleWidth < 600 ? PHONE_SCALE : 1) * size
    }
    const scaledWidth = (y: number, size = 1) => DINO_WIDTH * scaleFor(y, size)
    const preferredGap = (aY: number, bY: number, aScale = 1, bScale = 1) =>
      PREFERRED_GAP * (scaledWidth(aY, aScale) + scaledWidth(bY, bScale)) / 2
    const safeX = (y: number, currentBounds: Bounds, size = 1) => {
      const halfWidth = scaledWidth(y, size) / 2
      let left = currentBounds.left + halfWidth
      let right = currentBounds.right - halfWidth
      if (y < 420) left = Math.max(left, 260 + halfWidth)
      if (y > 490) left = Math.max(left, 190 + halfWidth)
      if (left > right) left = right = (left + right) / 2
      return { left, right }
    }

    const elements = Array.from(layer.querySelectorAll<SVGGElement>(':scope > .dino-instance'))
    const ambientElements = elements.filter((element) => element.dataset.created !== 'true')
    const wanderers: Wanderer[] = elements.map((element, index) => {
      const startX = Number(element.dataset.startX) || 500
      const startY = Number(element.dataset.startY) || 450
      const id = element.dataset.animalId ?? 'triceratops'
      const size = speciesScale(id)
      const { left, right } = safeX(startY, bounds, size)
      const now = performance.now() / 1000
      const entering = element.dataset.entering === 'true'
      const created = element.dataset.created === 'true'
      const walkIn = created && entering && !reducedMotion.matches
      const start = { x: Math.min(right, Math.max(left, startX)), y: startY }
      if (walkIn) setAttributeIfChanged(element, 'data-walk-in', 'true')
      const legs = new Map(
        Array.from(element.querySelectorAll<SVGGElement>('[data-walk-part]')).map((leg) => [
          leg.dataset.walkPart ?? '',
          leg,
        ]),
      )
      const pivotYs = [...legs.values()].map((leg) => Number(leg.dataset.pivot?.split(',')[1]) || 700)
      return {
        element,
        body: element.querySelector<SVGGElement>('[data-body-bob]'),
        legs,
        x: created ? randomBetween(left, right) : start.x,
        y: created ? randomBetween(MIN_GROUND + 8, MAX_GROUND - 4) : startY,
        targetX: start.x,
        targetY: startY,
        speed: (walkIn ? randomBetween(65, 78) : randomBetween(25, 45)) * speciesSpeed(id),
        mode: walkIn ? 'walk' : 'pause',
        pauseUntil: now + randomBetween(0.3, 1.2) + index * 0.08,
        facing: 1,
        entering,
        walkIn,
        walkPhase: Math.random() * Math.PI * 2,
        legAngle: 0,
        active: element.dataset.active === 'true',
        startX,
        startY,
        speciesScale: size,
        speedScale: speciesSpeed(id),
        biped: isBiped(id),
        legAmplitude: speciesLegAmplitude(id),
        legLength: pivotYs.length ? 1024 - pivotYs.reduce((a, b) => a + b, 0) / pivotYs.length : 300,
      }
    })

    const distanceScore = (x: number, y: number, size: number, otherX: number, otherY: number, otherSize: number) => {
      const dx = Math.abs(x - otherX)
      const dy = Math.abs(y - otherY)
      if (dy <= LANE_TOLERANCE) {
        const gap = preferredGap(y, otherY, size, otherSize)
        return dx < gap ? -500 - (gap - dx) * 10 : Math.min(dx - gap, 120) * 0.08
      }
      return Math.min(Math.hypot(dx, dy), 180) * 0.02
    }

    const scorePosition = (wanderer: Wanderer, position: Position) =>
      wanderers.reduce((score, other) => {
        if (other === wanderer) return score
        return score
          + distanceScore(position.x, position.y, wanderer.speciesScale, other.x, other.y, other.speciesScale)
          + distanceScore(position.x, position.y, wanderer.speciesScale, other.targetX, other.targetY, other.speciesScale)
      }, 0)

    const pickPosition = (
      wanderer: Wanderer,
      currentBounds: Bounds & { visibleWidth: number },
      preferInner = false,
    ): Position => {
      let best = { x: wanderer.x, y: wanderer.y }
      let bestScore = -Infinity
      const yRange = MAX_GROUND - 4 - (MIN_GROUND + 8)
      const phoneLanes = [MIN_GROUND + 2, MIN_GROUND + 40, MIN_GROUND + 80, MAX_GROUND - 2]
      for (let attempt = 0; attempt < 12; attempt += 1) {
        const y = visibleWidth < 600
          ? phoneLanes[Math.floor(attempt / 3)] + randomBetween(-0.35, 0.35)
          : MIN_GROUND + 8 + ((attempt + Math.random()) / 12) * yRange
        let { left, right } = safeX(y, currentBounds, wanderer.speciesScale)
        if (preferInner) {
          const center = currentBounds.visibleWidth / 2
          const innerLeft = Math.max(left, center - currentBounds.visibleWidth / 4)
          const innerRight = Math.min(right, center + currentBounds.visibleWidth / 4)
          if (innerLeft <= innerRight) {
            left = innerLeft
            right = innerRight
          }
        }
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
      if (wanderer.element.dataset.created === 'true') continue
      const index = ambientIndex++
      wanderer.y = visibleWidth < 600
        ? [MIN_GROUND + 2, MIN_GROUND + 40, MIN_GROUND + 80][index % 3]
        : index % 2 === 0 ? MIN_GROUND + 2 : MAX_GROUND - 2
      const { left, right } = safeX(wanderer.y, bounds, wanderer.speciesScale)
      const spacing = ambientCount > 1 ? index / (ambientCount - 1) : 0.5
      wanderer.x = left + spacing * (right - left)
      wanderer.targetX = wanderer.x
      wanderer.targetY = wanderer.y
    }

    for (const wanderer of wanderers) {
      if (wanderer.element.dataset.created !== 'true') continue
      const position = pickPosition(wanderer, bounds, wanderer.entering && !reducedMotion.matches)
      wanderer.y = position.y
      wanderer.targetX = position.x
      wanderer.targetY = position.y
      if (wanderer.entering && !reducedMotion.matches) {
        const edges = visibleEdges(bounds)
        const fromLeft = position.x < bounds.visibleWidth / 2
        wanderer.x = fromLeft
          ? edges.left - scaledWidth(position.y, wanderer.speciesScale) * 0.6
          : edges.right + scaledWidth(position.y, wanderer.speciesScale) * 0.6
        wanderer.facing = fromLeft ? 1 : -1
        wanderer.speed = randomBetween(65, 78) * wanderer.speedScale
        wanderer.walkIn = true
        wanderer.mode = 'walk'
      } else {
        wanderer.x = position.x
        wanderer.walkIn = false
        wanderer.mode = 'pause'
      }
    }

    const setTransform = (wanderer: Wanderer, angle = 0, bob = 0) => {
      const scale = scaleFor(wanderer.y, wanderer.speciesScale)
      setAttributeIfChanged(
        wanderer.element,
        'transform',
        `translate(${wanderer.x.toFixed(2)} ${wanderer.y.toFixed(2)}) scale(${(wanderer.facing * scale).toFixed(3)} ${scale.toFixed(3)}) translate(${-DINO_WIDTH / 2} ${-DINO_HEIGHT})`,
      )
      if (wanderer.body) setAttributeIfChanged(wanderer.body, 'transform', `translate(0 ${bob.toFixed(2)})`)
      for (const leg of wanderer.legs.values()) {
        const pivot = leg.dataset.pivot?.split(',').map(Number) ?? []
        if (pivot.length !== 2) continue
        const phase = Number(leg.dataset.phase) || 0
        setAttributeIfChanged(leg, 'transform', `rotate(${(angle * Math.cos(phase)).toFixed(2)} ${pivot[0]} ${pivot[1]})`)
      }
    }

    const spreadOnPhone = (currentBounds: Bounds & { visibleWidth: number }) => {
      if (currentBounds.visibleWidth >= 600) return
      const lanes = [MIN_GROUND + 2, MIN_GROUND + 40, MIN_GROUND + 80, MAX_GROUND - 2]
      const groups = new Map<number, Wanderer[]>()
      wanderers.filter((wanderer) => !wanderer.walkIn).forEach((wanderer, index) => {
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
          wanderer.pauseUntil = performance.now() / 1000 + 1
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
      const dx = wanderer.targetX - wanderer.x
      if (Math.abs(dx) > 1) wanderer.facing = Math.sign(dx)
    }
    const hasNearbyNeighbor = (wanderer: Wanderer) => wanderers.some((other) =>
      other !== wanderer
      && Math.abs(wanderer.y - other.y) <= LANE_TOLERANCE
      && Math.abs(wanderer.x - other.x) < preferredGap(wanderer.y, other.y, wanderer.speciesScale, other.speciesScale),
    )

    const setStill = () => {
      const currentBounds = visibleBounds()
      visibleWidth = currentBounds.visibleWidth
      spreadOnPhone(currentBounds)
      for (const wanderer of wanderers) {
        if (!wanderer.walkIn && currentBounds.visibleWidth < 600) {
          wanderer.facing = 1
          setAttributeIfChanged(wanderer.element, 'data-walk-in', 'false')
          setTransform(wanderer)
          continue
        }
        const position = pickPosition(wanderer, currentBounds, wanderer.entering)
        wanderer.x = position.x
        wanderer.y = position.y
        wanderer.targetX = position.x
        wanderer.targetY = position.y
        wanderer.walkIn = false
        setAttributeIfChanged(wanderer.element, 'data-walk-in', 'false')
        wanderer.facing = 1
        setTransform(wanderer)
      }
      sortByDepth()
    }

    spreadOnPhone(bounds)
    for (const wanderer of wanderers) setTransform(wanderer)

    let previousTime = 0
    let frame = 0
    let previousOrder = ''

    const tick = (timestamp: number) => {
      if (reducedMotion.matches) {
        setStill()
        frame = 0
        return
      }

      const now = timestamp / 1000
      const dt = previousTime ? Math.min(0.06, (timestamp - previousTime) / 1000) : 0
      previousTime = timestamp
      const currentBounds = visibleBounds()
      visibleWidth = currentBounds.visibleWidth

      for (const wanderer of wanderers) {
        if (!wanderer.active) continue
        if (!wanderer.walkIn && wanderer.mode === 'pause' && hasNearbyNeighbor(wanderer)) {
          chooseTarget(wanderer, currentBounds)
          wanderer.mode = 'walk'
          wanderer.speed = Math.min(wanderer.speed, 38 * wanderer.speedScale)
        }
        const { left, right } = safeX(wanderer.y, currentBounds, wanderer.speciesScale)
        if (wanderer.walkIn && wanderer.x >= left && wanderer.x <= right) {
          wanderer.walkIn = false
          setAttributeIfChanged(wanderer.element, 'data-walk-in', 'false')
        }
        if (!wanderer.walkIn && (wanderer.x < left || wanderer.x > right)) {
          wanderer.x = Math.min(right, Math.max(left, wanderer.x))
          chooseTarget(wanderer, currentBounds)
        }

        let walking = false
        if (wanderer.mode === 'pause' && now >= wanderer.pauseUntil) {
          chooseTarget(wanderer, currentBounds)
          wanderer.mode = 'walk'
        }
        if (wanderer.mode === 'walk') {
          const dx = wanderer.targetX - wanderer.x
          const dy = wanderer.targetY - wanderer.y
          const distance = Math.hypot(dx, dy)
          if (distance < 1.2) {
            wanderer.pauseUntil = now + randomBetween(1.2, 3.5)
            wanderer.mode = 'pause'
          } else {
            const step = Math.min(distance, wanderer.speed * dt)
            const nextX = wanderer.x + (dx / distance) * step
            const nextY = wanderer.y + (dy / distance) * step
            const direction = Math.sign(dx)
            const blocked = !wanderer.walkIn && wanderers.some((other) => {
              if (other === wanderer) return false
              const currentLane = Math.abs(wanderer.y - other.y) <= LANE_TOLERANCE
              const nextLane = Math.abs(nextY - other.y) <= LANE_TOLERANCE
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
              wanderer.facing = direction || wanderer.facing
              wanderer.x = nextX
              wanderer.y = nextY
            }
          }
        }

        const amplitude = wanderer.legAmplitude
        if (walking) {
          const legLength = Math.max(1, wanderer.legLength * DINO_WIDTH / 1536 * scaleFor(wanderer.y, wanderer.speciesScale))
          wanderer.walkPhase += dt * wanderer.speed / legLength * 3.45
          wanderer.legAngle = Math.sin(wanderer.walkPhase) * amplitude
        }
        else wanderer.legAngle += (0 - wanderer.legAngle) * Math.min(1, dt * 8)
        const bob = -Math.abs(wanderer.legAngle / amplitude) * 3 * (wanderer.biped ? 1.4 : 1)
        setTransform(wanderer, wanderer.legAngle, bob)
      }

      for (let i = 0; i < wanderers.length; i += 1) for (let j = i + 1; j < wanderers.length; j += 1) {
        const a = wanderers[i], b = wanderers[j]
        if (Math.abs(a.y - b.y) > LANE_TOLERANCE) continue
        const gap = preferredGap(a.y, b.y, a.speciesScale, b.speciesScale)
        if (Math.abs(a.x - b.x) >= gap) continue
        const candidates = [a, b].filter((actor) => actor.active && !actor.walkIn)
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
          const step = Math.min(gap - separation + 1, choice.space, 38 * dt)
          if (step <= 0) break
          choice.actor.x += choice.direction * step
          choice.actor.facing = choice.direction
          if (targetDistance >= gap) {
            choice.actor.targetX = targetX
            choice.actor.targetY = choice.actor.y
          } else chooseTarget(choice.actor, currentBounds)
          choice.actor.mode = 'walk'
          choice.actor.speed = Math.max(choice.actor.speed, 38 * choice.actor.speedScale)
          const legLength = Math.max(1, choice.actor.legLength * DINO_WIDTH / 1536 * scaleFor(choice.actor.y, choice.actor.speciesScale))
          choice.actor.walkPhase += dt * choice.actor.speed / legLength * 3.45
          const amplitude = choice.actor.legAmplitude
          choice.actor.legAngle = Math.sin(choice.actor.walkPhase) * amplitude
          setTransform(choice.actor, choice.actor.legAngle, -Math.abs(choice.actor.legAngle / amplitude) * 3 * (choice.actor.biped ? 1.4 : 1))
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
      frame = requestAnimationFrame(tick)
    }

    const observer = new ResizeObserver(() => {
      const currentBounds = visibleBounds()
      visibleWidth = currentBounds.visibleWidth
      spreadOnPhone(currentBounds)
      for (const wanderer of wanderers) {
        if (wanderer.walkIn) {
          setTransform(wanderer)
          continue
        }
        const { left, right } = safeX(wanderer.y, currentBounds, wanderer.speciesScale)
        wanderer.x = Math.min(right, Math.max(left, wanderer.x))
        if (wanderer.active) chooseTarget(wanderer, currentBounds)
        setTransform(wanderer)
      }
    })
    observer.observe(scene)
    const handleMotionChange = () => {
      previousTime = 0
      if (reducedMotion.matches) setStill()
      else if (!frame) frame = requestAnimationFrame(tick)
    }
    reducedMotion.addEventListener('change', handleMotionChange)

    if (reducedMotion.matches) setStill()
    else frame = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      reducedMotion.removeEventListener('change', handleMotionChange)
    }
  }, [creationKey, layerRef, sceneRef])
}
