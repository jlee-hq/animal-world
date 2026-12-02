import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { getAnimal, getGeneratedAnimal, type AnimalId, type AmbientAnimal, type Creation } from './animals'
import { setMotionPaused } from './motion'
import { ForegroundFerns, SceneLife } from './SceneLife'
import { useSkyWanderers } from './useSkyWanderers'
import { useWanderers } from './useWanderers'

const IMAGE_WIDTH = 768
const IMAGE_HEIGHT = 512
const ANIMAL_WIDTH = 230
const ANIMAL_HEIGHT = ANIMAL_WIDTH * IMAGE_HEIGHT / IMAGE_WIDTH
const FOOT_Y = 434 * ANIMAL_WIDTH / IMAGE_WIDTH
const WING_ROOT_PATCH_RADIUS = 110
const WING_ROOT_PATCH_FEATHER = 15

type Actor = {
  id: string
  animalId: AnimalId
  startX: number
  startY: number
  active: boolean
  created: boolean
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
    ? `translate(${actor.startX} ${actor.startY}) scale(.6) translate(${-ANIMAL_WIDTH / 2} ${-ANIMAL_HEIGHT / 2})`
    : `translate(${actor.startX} ${actor.startY}) scale(${0.8 * animal.scale}) translate(${-ANIMAL_WIDTH / 2} ${-FOOT_Y})`

  return (
    <g
      className={`${sky ? 'sky-instance' : 'dino-instance'} animal-instance${actor.created ? ' dino-created' : ''}`}
      data-active={actor.active}
      data-animal-id={actor.animalId}
      data-created={actor.created}
      data-dino-id={actor.id}
      data-entrance-ready={actor.created ? partsReady : undefined}
      data-start-x={actor.startX}
      data-start-y={actor.startY}
      key={actor.id}
      transform={initialTransform}
    >
      <g data-body-bob transform="translate(0 0)">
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
                  <g
                    data-motion={spec?.motion}
                    data-part-id={part.id}
                    data-phase={spec?.phase}
                    data-pivot={spec?.pivot ? `${spec.pivot.x},${spec.pivot.y}` : part.pivot ? `${part.pivot.x},${part.pivot.y}` : undefined}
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
                </g>
              )
            })}
        </svg>
      </g>
    </g>
  )
}

export function WorldScene({ creations, ambient, paused }: { creations: Creation[]; ambient: AmbientAnimal[]; paused: boolean }) {
  const sceneRef = useRef<HTMLDivElement>(null)
  const groundLayerRef = useRef<SVGGElement>(null)
  const skyLayerRef = useRef<SVGGElement>(null)
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 599px)').matches)
  const visibleAmbient = narrow ? ambient.filter((animal) => animal.animalId !== 'trex') : ambient
  const creationKey = [...creations.map((creation) => creation.id), ...visibleAmbient.map((animal) => animal.id)].join('|')
  const groundCreations = creations.filter((creation) => getAnimal(creation.animalId).habitat === 'ground')
  const skyCreations = creations.filter((creation) => getAnimal(creation.animalId).habitat === 'sky')
  const groundAmbient = visibleAmbient.filter((animal) => getAnimal(animal.animalId).habitat === 'ground')
  const skyAmbient = visibleAmbient.filter((animal) => getAnimal(animal.animalId).habitat === 'sky')
  const groundActiveFrom = Math.max(0, groundCreations.length - 10)
  const skyActiveFrom = Math.max(0, skyCreations.length - 4)
  const groundActors: Actor[] = [
    ...groundAmbient.map((animal, index) => ({
      id: animal.id,
      animalId: animal.animalId,
      parts: animal.parts,
      startX: [250, 500, 750][index] ?? 500,
      startY: [440, 475, 505][index] ?? 470,
      active: true,
      created: false,
    })),
    ...groundCreations.map((creation, index) => ({
      id: creation.id,
      animalId: creation.animalId,
      parts: creation.parts,
      startX: 400 + (index % 4) * 48,
      startY: 430 + (index % 3) * 24,
      active: index >= groundActiveFrom,
      created: true,
    })),
  ]
  const skyActors: Actor[] = [
    ...skyAmbient.map((animal, index) => ({
      id: animal.id,
      animalId: animal.animalId,
      parts: animal.parts,
      startX: 330 + index * 260,
      startY: 90 + index * 65,
      active: true,
      created: false,
    })),
    ...skyCreations.map((creation, index) => ({
      id: creation.id,
      animalId: creation.animalId,
      parts: creation.parts,
      startX: 400 + (index % 3) * 70,
      startY: 95 + (index % 3) * 35,
      active: index >= skyActiveFrom,
      created: true,
    })),
  ]

  useEffect(() => {
    const preference = window.matchMedia('(max-width: 599px)')
    const update = () => setNarrow(preference.matches)
    preference.addEventListener('change', update)
    return () => preference.removeEventListener('change', update)
  }, [])

  useLayoutEffect(() => {
    const svg = sceneRef.current?.querySelector('svg')
    setMotionPaused(paused)
    if (paused) svg?.pauseAnimations()
    else svg?.unpauseAnimations()
    return () => {
      if (paused) setMotionPaused(false)
      svg?.unpauseAnimations()
    }
  }, [paused])

  useWanderers(sceneRef, groundLayerRef, creationKey, paused)
  useSkyWanderers(sceneRef, skyLayerRef, creationKey, paused)

  return (
    <div className="world-scene" ref={sceneRef}>
      <svg
        aria-label="A lush prehistoric valley with cliffs, a waterfall, meadow, and flying pteranodons"
        className="scene-art"
        preserveAspectRatio="xMinYMid slice"
        role="img"
        viewBox="0 0 1000 560"
      >
        <image href={`${import.meta.env.BASE_URL}scenes/dinosaur-valley.webp`} x="0" y="0" width="1000" height="560" preserveAspectRatio="xMinYMid slice" />
        <SceneLife />
        <g ref={skyLayerRef} className="sky-layer">
          {skyActors.map((actor) => <AnimalActor actor={actor} paused={paused} key={actor.id} />)}
        </g>
        <g ref={groundLayerRef} className="dinos-layer">
          {groundActors.map((actor) => <AnimalActor actor={actor} paused={paused} key={actor.id} />)}
        </g>
        <ForegroundFerns />
      </svg>
      <div className="scene-vignette" />
    </div>
  )
}
