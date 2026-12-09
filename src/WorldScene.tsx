import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { getAnimal, getGeneratedAnimal, type AnimalId, type AmbientAnimal, type Creation } from './animals'
import { setMotionPaused } from './motion'
import { useSkyWanderers } from './useSkyWanderers'
import { useWanderers } from './useWanderers'
import type { WorldConfig } from './worlds'
import type { WorldId } from './animalSpecs'

const IMAGE_WIDTH = 768
const IMAGE_HEIGHT = 512
const ANIMAL_WIDTH = 230
const ANIMAL_HEIGHT = ANIMAL_WIDTH * IMAGE_HEIGHT / IMAGE_WIDTH
const FOOT_Y = 434 * ANIMAL_WIDTH / IMAGE_WIDTH
const WING_ROOT_PATCH_RADIUS = 110
const WING_ROOT_PATCH_FEATHER = 15
const BEND_OVERLAP = 6
type RuntimeBend = NonNullable<ReturnType<typeof getGeneratedAnimal>['parts'][number]['bend']>

function makeBendBands(bend: RuntimeBend) {
  const [[x0, y0], [x1, y1]] = bend.cut
  const dx = x1 - x0
  const dy = y1 - y0
  const length = Math.hypot(dx, dy)
  const tangentX = dx / length
  const tangentY = dy / length
  const normalX = (dy / length) * bend.side
  const normalY = (-dx / length) * bend.side
  const bandWidth = bend.width / bend.steps
  const extent = 4000
  return Array.from({ length: bend.steps + 1 }, (_, index) => {
    const lower = index === 0 ? -bend.overlap : index * bandWidth - BEND_OVERLAP
    const upper = index === bend.steps ? 2000 : (index + 1) * bandWidth
    const point = (along: number, distance: number) =>
      `${x0 + tangentX * along + normalX * distance},${y0 + tangentY * along + normalY * distance}`
    return {
      index,
      fraction: (index + 1) / (bend.steps + 1),
      points: [
        point(-extent, lower),
        point(extent, lower),
        point(extent, upper),
        point(-extent, upper),
      ].join(' '),
    }
  })
}

type Actor = {
  id: string
  animalId: AnimalId
  startX: number
  startY: number
  active: boolean
  created: boolean
  hidden: boolean
  leaving: boolean
  parts: Creation['parts']
}

function AnimalActor({ actor, paused }: { actor: Actor; paused: boolean }) {
  const animal = getAnimal(actor.animalId)
  const generated = getGeneratedAnimal(animal.id)
  const [partsReady, setPartsReady] = useState(!actor.created)
  const readyTimeoutRemaining = useRef(1500)

  useEffect(() => {
    if (!actor.created) return
    let active = true
    const decoded = Promise.all(actor.parts.map((part) => {
      const image = new Image()
      image.src = part.image
      if (typeof image.decode === 'function') return image.decode().then(() => undefined, () => undefined)
      return new Promise<void>((resolve) => {
        image.onload = () => resolve()
        image.onerror = () => resolve()
        if (image.complete) resolve()
      })
    }))
    void decoded.then(() => {
      if (active) setPartsReady(true)
    })
    return () => {
      active = false
    }
  }, [actor.created, actor.id, actor.parts])

  useEffect(() => {
    if (!actor.created || partsReady || paused) return
    const started = performance.now()
    const timeout = window.setTimeout(() => {
      readyTimeoutRemaining.current = 0
      setPartsReady(true)
    }, readyTimeoutRemaining.current)
    return () => {
      window.clearTimeout(timeout)
      readyTimeoutRemaining.current = Math.max(0, readyTimeoutRemaining.current - (performance.now() - started))
    }
  }, [actor.created, actor.id, actor.parts, partsReady, paused])

  const sky = animal.habitat === 'sky'
  const initialTransform = sky
    ? `translate(${actor.startX} ${actor.startY}) scale(${0.6 * animal.scale}) translate(${-ANIMAL_WIDTH / 2} ${-ANIMAL_HEIGHT / 2})`
    : `translate(${actor.startX} ${actor.startY}) scale(${0.8 * animal.scale}) translate(${-ANIMAL_WIDTH / 2} ${-FOOT_Y})`

  return (
    <g
      className={`${sky ? 'sky-instance' : 'dino-instance'} animal-instance${actor.created ? ' dino-created' : ''}`}
      data-active={actor.active}
      data-animal-id={actor.animalId}
      data-created={actor.created}
      data-dino-id={actor.id}
      data-hidden={actor.hidden}
      data-leaving={actor.leaving}
      data-can-mirror={animal.canMirror !== false}
      data-entrance-ready={actor.created ? partsReady : undefined}
      data-start-x={actor.startX}
      data-start-y={actor.startY}
      visibility={actor.hidden ? 'hidden' : undefined}
      key={actor.id}
      transform={initialTransform}
    >
      <g data-body-bob data-body-bob-amplitude={animal.bodyBobAmplitude} data-body-bob-rate={animal.bodyBobRate} transform="translate(0 0)">
        <svg x="0" y="0" width={ANIMAL_WIDTH} height={ANIMAL_HEIGHT} viewBox={`0 0 ${IMAGE_WIDTH} ${IMAGE_HEIGHT}`} overflow="visible">
          {actor.parts.map((part) => {
              const spec = generated.parts.find((candidate) => candidate.id === part.id)
              const rootPatchId = `wing-root-${actor.id}-${part.id}`
              const partMaskId = `animal-mask-${actor.id}-${part.id}`
              const hasRootPatch = animal.id === 'pteranodon' && spec?.motion === 'wing' && part.pivot
              const imageX = part.fullImage ? 0 : part.x
              const imageY = part.fullImage ? 0 : part.y
              const imageWidth = part.fullImage ? IMAGE_WIDTH : part.w
              const imageHeight = part.fullImage ? IMAGE_HEIGHT : part.h
              const bend = spec?.bend
              const bendBands = bend ? makeBendBands(bend) : []
              return (
                <g key={part.id}>
                  {part.mask && (
                    <defs>
                      <mask
                        height={IMAGE_HEIGHT}
                        id={partMaskId}
                        maskContentUnits="userSpaceOnUse"
                        maskUnits="userSpaceOnUse"
                        mask-type="alpha"
                        width={IMAGE_WIDTH}
                        x="0"
                        y="0"
                      >
                        <image
                          href={part.mask}
                          x={part.x}
                          y={part.y}
                          width={part.w}
                          height={part.h}
                          preserveAspectRatio="none"
                        />
                      </mask>
                    </defs>
                  )}
                  {hasRootPatch && part.pivot && (
                    <>
                      <defs>
                        <radialGradient
                          cx={part.pivot.x}
                          cy={part.pivot.y}
                          id={`${rootPatchId}-gradient`}
                          gradientUnits="userSpaceOnUse"
                          r={WING_ROOT_PATCH_RADIUS}
                        >
                          <stop offset="0" stopColor="white" />
                          <stop
                            offset={(WING_ROOT_PATCH_RADIUS - WING_ROOT_PATCH_FEATHER) / WING_ROOT_PATCH_RADIUS}
                            stopColor="white"
                          />
                          <stop offset="1" stopColor="white" stopOpacity="0" />
                        </radialGradient>
                        <mask
                          height={WING_ROOT_PATCH_RADIUS * 2}
                          id={`${rootPatchId}-mask`}
                          maskContentUnits="userSpaceOnUse"
                          maskUnits="userSpaceOnUse"
                          mask-type="alpha"
                          width={WING_ROOT_PATCH_RADIUS * 2}
                          x={part.pivot.x - WING_ROOT_PATCH_RADIUS}
                          y={part.pivot.y - WING_ROOT_PATCH_RADIUS}
                        >
                          <rect
                            fill={`url(#${rootPatchId}-gradient)`}
                            height={WING_ROOT_PATCH_RADIUS * 2}
                            width={WING_ROOT_PATCH_RADIUS * 2}
                            x={part.pivot.x - WING_ROOT_PATCH_RADIUS}
                            y={part.pivot.y - WING_ROOT_PATCH_RADIUS}
                          />
                        </mask>
                      </defs>
                      <g mask={part.mask ? `url(#${partMaskId})` : undefined}>
                        <image
                          href={part.image}
                          mask={`url(#${rootPatchId}-mask)`}
                          x={imageX}
                          y={imageY}
                          width={imageWidth}
                          height={imageHeight}
                          preserveAspectRatio="none"
                        />
                      </g>
                    </>
                  )}
                  {bend && spec?.pivot ? (
                    <g
                      data-idle-amplitude={spec.idle?.amplitude}
                      data-idle-part="true"
                      data-idle-pattern={spec.idle?.pattern}
                      data-idle-period={spec.idle?.period}
                      data-part-id={part.id}
                      data-pivot={`${spec.pivot.x},${spec.pivot.y}`}
                      data-motion={spec.motion}
                      data-motion-amplitude={spec.motionAmplitude}
                      data-motion-rate={spec.motionRate}
                    >
                      <defs>
                        {bendBands.map((band) => (
                          <clipPath
                            clipPathUnits="userSpaceOnUse"
                            id={`${partMaskId}-bend-${band.index}`}
                            key={band.index}
                          >
                            <polygon points={band.points} />
                          </clipPath>
                        ))}
                      </defs>
                      {[...bendBands].reverse().map((band) => (
                        <g
                          clipPath={`url(#${partMaskId}-bend-${band.index})`}
                          data-bend-band={band.index}
                          data-bend-fraction={band.fraction}
                          key={band.index}
                          mask={part.mask ? `url(#${partMaskId})` : undefined}
                          transform={`rotate(0 ${spec.pivot!.x} ${spec.pivot!.y})`}
                        >
                          <image
                            href={part.image}
                            x={imageX}
                            y={imageY}
                            width={imageWidth}
                            height={imageHeight}
                            preserveAspectRatio="none"
                          />
                        </g>
                      ))}
                    </g>
                  ) : (
                    <g
                      data-motion={spec?.motion}
                      data-motion-amplitude={spec?.motionAmplitude}
                      data-motion-rate={spec?.motionRate}
                      data-part-id={part.id}
                      data-phase={spec?.phase}
                      data-idle-amplitude={spec?.idle?.amplitude}
                      data-idle-pattern={spec?.idle?.pattern}
                      data-idle-period={spec?.idle?.period}
                      data-pivot={spec?.pivot ? `${spec.pivot.x},${spec.pivot.y}` : part.pivot ? `${part.pivot.x},${part.pivot.y}` : undefined}
                      data-idle-part={spec?.motion === 'idle' ? 'true' : undefined}
                      data-walk-part={spec?.motion === 'leg' ? part.id : undefined}
                      opacity={part.id === 'headRoar' ? 0 : undefined}
                      transform={part.pivot ? `rotate(0 ${part.pivot.x} ${part.pivot.y})` : undefined}
                      mask={part.mask ? `url(#${partMaskId})` : undefined}
                    >
                      <image
                        href={part.image}
                        x={imageX}
                        y={imageY}
                        width={imageWidth}
                        height={imageHeight}
                        preserveAspectRatio="none"
                      />
                    </g>
                  )}
                </g>
              )
            })}
        </svg>
      </g>
    </g>
  )
}

export const WorldScene = memo(function WorldScene({
  world,
  creations,
  ambient,
  evictedAmbientIds,
  leavingIds,
  onActorExited,
  paused,
  narrow,
}: {
  world: WorldConfig
  creations: Creation[]
  ambient: AmbientAnimal[]
  evictedAmbientIds: string[]
  leavingIds: string[]
  onActorExited: (worldId: WorldId, id: string) => void
  paused: boolean
  narrow: boolean
}) {
  const sceneRef = useRef<HTMLDivElement>(null)
  const groundLayerRef = useRef<SVGGElement>(null)
  const skyLayerRef = useRef<SVGGElement>(null)
  const SceneLifeOverlay = world.sceneLife
  const SceneForeground = world.sceneForeground
  const onWorldActorExited = useCallback((id: string) => onActorExited(world.id, id), [onActorExited, world.id])
  const leaving = new Set(leavingIds)
  const ambientMembers = ambient.filter((animal) => !evictedAmbientIds.includes(animal.id))
  const groundMembers = [
    ...ambientMembers.filter((animal) => getAnimal(animal.animalId).habitat === 'ground'),
    ...creations.filter((creation) => getAnimal(creation.animalId).habitat === 'ground'),
  ]
  const skyMembers = [
    ...ambientMembers.filter((animal) => getAnimal(animal.animalId).habitat === 'sky'),
    ...creations.filter((creation) => getAnimal(creation.animalId).habitat === 'sky'),
  ]
  const groundActive = groundMembers.filter((member) => !leaving.has(member.id)).slice(-world.groundLimit)
  const groundLeaving = groundMembers.filter((member) => leaving.has(member.id))
  const skyActive = skyMembers.filter((member) => !leaving.has(member.id)).slice(-world.skyLimit)
  const skyLeaving = skyMembers.filter((member) => leaving.has(member.id))
  const buildActors = (members: Array<AmbientAnimal | Creation>, habitat: 'ground' | 'sky'): Actor[] => members.map((member, index) => {
    const created = !member.id.startsWith('ambient-')
    const isLeaving = leaving.has(member.id)
    return {
      id: member.id,
      animalId: member.animalId,
      parts: member.parts,
      startX: habitat === 'ground'
        ? created
          ? world.ground.createdStartX + (index % world.ground.createdXCount) * world.ground.createdStepX
          : world.ground.initialX[index] ?? world.ground.defaultStartX
        : created
          ? world.sky.createdStartX + (index % world.sky.createdXCount) * world.sky.createdStepX
          : world.sky.initialStartX + index * world.sky.initialStepX,
      startY: habitat === 'ground'
        ? created
          ? world.ground.createdStartY + (index % world.ground.createdYCount) * world.ground.createdStepY
          : world.ground.initialY[index] ?? world.ground.defaultStartY
        : created
          ? world.sky.createdStartY + (index % world.sky.createdYCount) * world.sky.createdStepY
          : world.sky.initialStartY + index * world.sky.initialStepY,
      active: true,
      created,
      hidden: habitat === 'ground' && narrow && groundActive.length === world.groundLimit && !isLeaving && member.id === groundActive[0]?.id,
      leaving: isLeaving,
    }
  })
  const groundActors = [...buildActors(groundActive, 'ground'), ...buildActors(groundLeaving, 'ground')]
  const skyActors = [...buildActors(skyActive, 'sky'), ...buildActors(skyLeaving, 'sky')]
  const creationKey = [...groundActors, ...skyActors].map((actor) => `${actor.id}:${actor.leaving}:${actor.hidden}`).join('|')

  useLayoutEffect(() => {
    const svg = sceneRef.current?.querySelector('svg')
    setMotionPaused(world.id, paused)
    if (paused) svg?.pauseAnimations()
    else svg?.unpauseAnimations()
    return () => {
      if (paused) setMotionPaused(world.id, false)
      svg?.unpauseAnimations()
    }
  }, [paused, world.id])

  useWanderers(sceneRef, groundLayerRef, creationKey, paused, onWorldActorExited, world.ground, world.viewWidth, world.viewHeight, world.id)
  useSkyWanderers(sceneRef, skyLayerRef, creationKey, paused, onWorldActorExited, world.sky, world.viewWidth, world.viewHeight, world.id)

  return (
    <div className="world-scene" ref={sceneRef}>
      <svg
        aria-label={world.sceneDescription}
        className="scene-art"
        preserveAspectRatio="xMinYMid slice"
        role="img"
        viewBox={`0 0 ${world.viewWidth} ${world.viewHeight}`}
      >
        <image href={`${import.meta.env.BASE_URL}${world.sceneBackground}`} x="0" y="0" width={world.viewWidth} height={world.viewHeight} preserveAspectRatio="xMinYMid slice" />
        <SceneLifeOverlay />
        <g ref={skyLayerRef} className="sky-layer">
          {skyActors.map((actor) => <AnimalActor actor={actor} paused={paused} key={actor.id} />)}
        </g>
        <g ref={groundLayerRef} className="dinos-layer">
          {groundActors.map((actor) => <AnimalActor actor={actor} paused={paused} key={actor.id} />)}
        </g>
        <SceneForeground />
      </svg>
      <div className="scene-vignette" />
    </div>
  )
})
