import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ColoringCanvas, createReleaseParts, type ColoringControls } from './ColoringCanvas'
import { ANIMALS, getAnimal, loadAnimal, type AnimalId, type Creation, type DerivedAnimal, type RasterPartImage } from './animals'
import { WorldScene } from './WorldScene'
import { WORLD_CONFIGS, WORLD_LIST } from './worlds'
import type { WorldId } from './animalSpecs'
import './App.css'

type Screen = 'start' | 'world' | 'picker' | 'color'
type WorldState = { creations: Creation[]; leavingIds: string[]; evictedAmbientIds: string[] }

const palette = [
  { name: 'Red', value: '#e53935' },
  { name: 'Orange', value: '#fb8c00' },
  { name: 'Yellow', value: '#fdd835' },
  { name: 'Lime', value: '#9ccc65' },
  { name: 'Green', value: '#43a047' },
  { name: 'Teal', value: '#00897b' },
  { name: 'Sky', value: '#4fc3f7' },
  { name: 'Blue', value: '#1e88e5' },
  { name: 'Navy', value: '#283593' },
  { name: 'Purple', value: '#8e24aa' },
  { name: 'Pink', value: '#ec407a' },
  { name: 'Peach', value: '#ffab91' },
  { name: 'Tan', value: '#d7a86e' },
  { name: 'Brown', value: '#8d5524' },
  { name: 'Gray', value: '#9e9e9e' },
  { name: 'Black', value: '#212121' },
]

const emptyWorldState = (): WorldState => ({ creations: [], leavingIds: [], evictedAmbientIds: [] })
const initialWorldStates: Record<WorldId, WorldState> = { valley: emptyWorldState(), ocean: emptyWorldState() }
const BASE_URL = import.meta.env.BASE_URL

function ArrowIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13m-5-5 5 5-5 5" /></svg>
}

function BackIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 5-7 7 7 7M7 12h12" /></svg>
}

function BrandMark() {
  return <span className="brand-mark" aria-hidden="true"><svg viewBox="0 0 36 36"><path d="M8 23c0-7 5-12 13-14l8-1-1 8c-1 8-6 13-13 13-4 0-7-2-7-6Z"/><path d="M9 29c4-6 9-10 16-14"/></svg></span>
}

type PageHeaderProps = {
  back: { label: string; onClick: () => void }
  title: string
  compactTitle?: string
  action?: ReactNode
}

function PageHeader({ back, title, compactTitle, action }: PageHeaderProps) {
  return (
    <header className="page-header">
      <button aria-label={back.label} className="page-header-back secondary-button" onClick={back.onClick} type="button">
        <BackIcon />
        <span className="page-header-back-label">{back.label}</span>
      </button>
      <h1 className="page-header-title" title={title}>
        <span className="page-header-title-full">{title}</span>
        {compactTitle && <span className="page-header-title-compact">{compactTitle}</span>}
      </h1>
      {action && <div className="page-header-action">{action}</div>}
    </header>
  )
}

function App() {
  const [screen, setScreen] = useState<Screen>('start')
  const [currentWorldId, setCurrentWorldId] = useState<WorldId>('valley')
  const [openedWorlds, setOpenedWorlds] = useState<WorldId[]>([])
  const [color, setColor] = useState(palette[0].value)
  const [selectedAnimalId, setSelectedAnimalId] = useState<AnimalId>('triceratops')
  const [canUndo, setCanUndo] = useState(false)
  const [worldStates, setWorldStates] = useState<Record<WorldId, WorldState>>(initialWorldStates)
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 599px)').matches)
  const [editorAssets, setEditorAssets] = useState<DerivedAnimal | null>(null)
  const coloringControls = useRef<ColoringControls>(null)
  const creationsRef = useRef<Record<WorldId, Creation[]>>({ valley: [], ocean: [] })
  const ambientByWorld = useMemo(() => ({
    valley: WORLD_CONFIGS.valley.ambient,
    ocean: WORLD_CONFIGS.ocean.ambient,
  }), [])
  const world = WORLD_CONFIGS[currentWorldId]
  const animal = getAnimal(selectedAnimalId)
  const handleCanUndoChange = useCallback((nextCanUndo: boolean) => setCanUndo(nextCanUndo), [])

  useLayoutEffect(() => {
    creationsRef.current.valley = worldStates.valley.creations
    creationsRef.current.ocean = worldStates.ocean.creations
  }, [worldStates])

  const changeScreen = (next: Screen) => {
    if (next !== 'color') {
      setEditorAssets(null)
      setCanUndo(false)
    }
    setScreen(next)
  }

  const openWorld = (worldId: WorldId) => {
    setCurrentWorldId(worldId)
    setOpenedWorlds((previous) => previous.includes(worldId) ? previous : [...previous, worldId])
    changeScreen('world')
  }

  useEffect(() => {
    const preference = window.matchMedia('(max-width: 599px)')
    const update = () => setNarrow(preference.matches)
    preference.addEventListener('change', update)
    return () => preference.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    if (screen !== 'color') return
    let active = true
    let loaded: DerivedAnimal | null = null
    void loadAnimal(getAnimal(selectedAnimalId)).then((assets) => {
      if (!active) {
        assets.dispose()
        return
      }
      loaded = assets
      setEditorAssets(assets)
    })
    return () => {
      active = false
      loaded?.dispose()
    }
  }, [screen, selectedAnimalId])

  const releaseAnimal = (animalId: AnimalId, parts: RasterPartImage[]) => {
    const creation = { id: crypto.randomUUID(), animalId, parts }
    const ownerWorldId = getAnimal(animalId).world
    const ownerWorld = WORLD_CONFIGS[ownerWorldId]
    const ownerState = worldStates[ownerWorldId]
    const habitat = getAnimal(animalId).habitat
    const limit = habitat === 'ground' ? ownerWorld.groundLimit : ownerWorld.skyLimit
    const members = [
      ...ownerWorld.ambient.filter((friend) => !ownerState.evictedAmbientIds.includes(friend.id)
        && !ownerState.leavingIds.includes(friend.id)
        && getAnimal(friend.animalId).habitat === habitat),
      ...ownerState.creations.filter((friend) => !ownerState.leavingIds.includes(friend.id)
        && getAnimal(friend.animalId).habitat === habitat),
      creation,
    ]
    const victim = members.length > limit ? members[0] : undefined
    setWorldStates((previous) => ({
      ...previous,
      [ownerWorldId]: {
        ...previous[ownerWorldId],
        creations: [...previous[ownerWorldId].creations, creation],
        leavingIds: victim ? [...previous[ownerWorldId].leavingIds, victim.id] : previous[ownerWorldId].leavingIds,
      },
    }))
    setCurrentWorldId(ownerWorldId)
    setOpenedWorlds((previous) => previous.includes(ownerWorldId) ? previous : [...previous, ownerWorldId])
    changeScreen('world')
  }

  const onActorExited = useCallback((worldId: WorldId, id: string) => {
    const ambient = ambientByWorld[worldId]
    const isAmbient = ambient.some((friend) => friend.id === id)
    if (!isAmbient) {
      const evicted = creationsRef.current[worldId].find((creation) => creation.id === id)
      if (evicted) {
        creationsRef.current[worldId] = creationsRef.current[worldId].filter((creation) => creation.id !== id)
        for (const part of evicted.parts) {
          if (part.image.startsWith('blob:')) URL.revokeObjectURL(part.image)
        }
      }
    }
    setWorldStates((previous) => {
      const state = previous[worldId]
      return {
        ...previous,
        [worldId]: {
          ...state,
          leavingIds: state.leavingIds.filter((leavingId) => leavingId !== id),
          evictedAmbientIds: isAmbient && !state.evictedAmbientIds.includes(id)
            ? [...state.evictedAmbientIds, id]
            : state.evictedAmbientIds,
          creations: isAmbient ? state.creations : state.creations.filter((creation) => creation.id !== id),
        },
      }
    })
  }, [ambientByWorld])

  const pickerAnimals = ANIMALS.filter((choice) => choice.world === currentWorldId)
  const releaseCurrentAnimal = async () => {
    if (!editorAssets) return
    const parts = await createReleaseParts(coloringControls.current?.getStrokes() ?? [], animal, editorAssets)
    releaseAnimal(animal.id, parts)
  }
  return (
    <main className="app-shell">
      {screen === 'start' && (
        <header className="topbar">
          <div className="brand">
            <BrandMark />
            <span>little wild</span>
          </div>
        </header>
      )}

      {screen === 'start' && (
        <section className="page start-page">
          <div className="start-heading">
            <h1>Choose your world</h1>
          </div>
          <div className="world-cards">
            {WORLD_LIST.map((choice) => (
              <button
                className="world-card"
                key={choice.id}
                onClick={() => openWorld(choice.id)}
                style={{ '--world-image': `url("${BASE_URL}${choice.sceneBackground}")` } as CSSProperties}
                type="button"
              >
                <span className="world-card-copy">
                  <strong>{choice.name}</strong>
                  <span className="world-card-arrow"><ArrowIcon /></span>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {openedWorlds.map((worldId) => {
        const pageWorld = WORLD_CONFIGS[worldId]
        const state = worldStates[worldId]
        const paused = screen !== 'world' || currentWorldId !== worldId
        return (
          <section
            aria-hidden={paused}
            className={`page world-page${paused ? ' world-page-cached' : ''}`}
            data-paused={paused}
            key={worldId}
          >
            <PageHeader
              action={(
                <button className="primary-button" onClick={() => changeScreen('picker')} type="button">
                  <span className="button-sparkle" aria-hidden="true">✦</span>
                  Color an animal
                  <ArrowIcon />
                </button>
              )}
              back={{ label: 'Worlds', onClick: () => changeScreen('start') }}
              title={pageWorld.name}
            />
            <div className="scene-slot">
              <div className="scene-card">
                <WorldScene
                  world={pageWorld}
                  creations={state.creations}
                  ambient={pageWorld.ambient}
                  evictedAmbientIds={state.evictedAmbientIds}
                  leavingIds={state.leavingIds}
                  onActorExited={onActorExited}
                  paused={paused}
                  narrow={narrow}
                />
              </div>
            </div>
            <div className="world-portrait-action">
              <button className="primary-button" onClick={() => changeScreen('picker')} type="button">
                <span className="button-sparkle" aria-hidden="true">✦</span>
                Color an animal
                <ArrowIcon />
              </button>
            </div>
          </section>
        )
      })}

      {screen === 'picker' && (
        <section className="page picker-page">
          <PageHeader back={{ label: 'Back', onClick: () => changeScreen('world') }} title="Who will you color?" />
          <div className="animal-choices">
            {pickerAnimals.map((choice) => (
              <button className="animal-choice" key={choice.id} onClick={() => {
                setCanUndo(false)
                setSelectedAnimalId(choice.id)
                changeScreen('color')
              }} type="button">
                <span className="choice-art"><img alt="" src={choice.thumb} /></span>
                <span className="choice-info"><strong>{choice.name}</strong></span>
                <span className="choice-arrow"><ArrowIcon /></span>
              </button>
            ))}
          </div>
        </section>
      )}

      {screen === 'color' && (
        <section className="page coloring-page">
          <PageHeader
            action={(
              <button className="primary-button release-button" disabled={!editorAssets} onClick={() => void releaseCurrentAnimal()} type="button">
                <span className="release-label-full">Release my friend</span>
                <span className="release-label-compact">Release</span>
                <ArrowIcon />
              </button>
            )}
            back={{ label: 'Animals', onClick: () => changeScreen('picker') }}
            compactTitle={animal.name}
            title={`Color your ${animal.name}`}
          />
          <div className="coloring-workspace">
            <div className="editor-card">
              {editorAssets
                ? <ColoringCanvas key={animal.id} animal={animal} derived={editorAssets} color={color} controlsRef={coloringControls} onCanUndoChange={handleCanUndoChange} />
                : <p className="editor-loading">Preparing your {animal.name}…</p>}
            </div>
            <div className="palette-panel">
              <div className="swatches" role="group" aria-label="Color palette">
                {palette.map((swatch) => (
                  <button
                    aria-label={swatch.name}
                    aria-pressed={color === swatch.value}
                    className={`swatch ${color === swatch.value ? 'selected' : ''}`}
                    key={swatch.value}
                    onClick={() => setColor(swatch.value)}
                    style={{ '--swatch': swatch.value } as CSSProperties}
                    type="button"
                  />
                ))}
              </div>
              <button className="undo-button secondary-button" disabled={!canUndo} onClick={() => coloringControls.current?.undo()} type="button">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 5 10l4-4M5 10h8a6 6 0 1 1 0 12h-2" /></svg>
                Undo
              </button>
            </div>
          </div>
          <p className="coloring-footer">Your finished friend will come play in {world.name}.</p>
        </section>
      )}
    </main>
  )
}

export default App
