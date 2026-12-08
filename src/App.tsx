import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { ColoringCanvas } from './ColoringCanvas'
import { ANIMALS, getAnimal, loadAnimal, prepareAmbientAssets, type AnimalId, type Creation, type DerivedAnimal, type RasterPartImage } from './animals'
import { WorldScene } from './WorldScene'
import { GROUND_LIMIT, SKY_LIMIT } from './motion'
import './App.css'

type Screen = 'world' | 'picker' | 'color'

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

function ArrowIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13m-5-5 5 5-5 5" /></svg>
}

function BackIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 5-7 7 7 7M7 12h12" /></svg>
}

function BrandMark() {
  return <span className="brand-mark" aria-hidden="true"><svg viewBox="0 0 36 36"><path d="M8 23c0-7 5-12 13-14l8-1-1 8c-1 8-6 13-13 13-4 0-7-2-7-6Z"/><path d="M9 29c4-6 9-10 16-14"/></svg></span>
}

function App() {
  const [screen, setScreen] = useState<Screen>('world')
  const [color, setColor] = useState(palette[0].value)
  const [selectedAnimalId, setSelectedAnimalId] = useState<AnimalId>('triceratops')
  const [creations, setCreations] = useState<Creation[]>([])
  const [leavingIds, setLeavingIds] = useState<string[]>([])
  const [evictedAmbientIds, setEvictedAmbientIds] = useState<string[]>([])
  const [releasedCount, setReleasedCount] = useState(0)
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 599px)').matches)
  const [editorAssets, setEditorAssets] = useState<DerivedAnimal | null>(null)
  const creationsRef = useRef(creations)
  useLayoutEffect(() => {
    creationsRef.current = creations
  }, [creations])
  const ambient = useMemo(() => prepareAmbientAssets(true), [])
  const animal = getAnimal(selectedAnimalId)
  const activeAmbient = ambient.filter((friend) => !evictedAmbientIds.includes(friend.id) && !leavingIds.includes(friend.id))
  const activeCreations = creations.filter((creation) => !leavingIds.includes(creation.id))
  const activeGround = [
    ...activeAmbient.filter((friend) => getAnimal(friend.animalId).habitat === 'ground'),
    ...activeCreations.filter((creation) => getAnimal(creation.animalId).habitat === 'ground'),
  ]
  const activeSky = [
    ...activeAmbient.filter((friend) => getAnimal(friend.animalId).habitat === 'sky'),
    ...activeCreations.filter((creation) => getAnimal(creation.animalId).habitat === 'sky'),
  ]
  const limitedGround = activeGround.slice(-GROUND_LIMIT)
  const limitedSky = activeSky.slice(-SKY_LIMIT)
  const roamingCount = (narrow ? limitedGround.slice(-4).length : limitedGround.length) + limitedSky.length
  const changeScreen = (next: Screen) => {
    if (next !== 'color') setEditorAssets(null)
    setScreen(next)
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
    const habitat = getAnimal(animalId).habitat
    const limit = habitat === 'ground' ? GROUND_LIMIT : SKY_LIMIT
    const members = [
      ...activeAmbient.filter((friend) => getAnimal(friend.animalId).habitat === habitat),
      ...activeCreations.filter((friend) => getAnimal(friend.animalId).habitat === habitat),
      creation,
    ]
    const victim = members.length > limit ? members[0] : undefined
    setCreations((previous) => [...previous, creation])
    if (victim) setLeavingIds((previous) => [...previous, victim.id])
    setReleasedCount((previous) => previous + 1)
    changeScreen('world')
  }

  const onActorExited = useCallback((id: string) => {
    setLeavingIds((previous) => previous.filter((leavingId) => leavingId !== id))
    if (ambient.some((friend) => friend.id === id)) {
      setEvictedAmbientIds((previous) => previous.includes(id) ? previous : [...previous, id])
      return
    }
    const evicted = creationsRef.current.find((creation) => creation.id === id)
    if (evicted) {
      creationsRef.current = creationsRef.current.filter((creation) => creation.id !== id)
      for (const part of evicted.parts) {
        if (part.image.startsWith('blob:')) URL.revokeObjectURL(part.image)
      }
    }
    setCreations((previous) => previous.filter((creation) => creation.id !== id))
  }, [ambient])

  return (
    <main className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={() => changeScreen('world')} type="button" aria-label="Little Wild home">
          <BrandMark />
          <span>little wild</span>
        </button>
        <div className="topbar-center"><span className="status-dot" />Little Wild</div>
        <div className="topbar-right">
          <span className="session-count">{releasedCount} {releasedCount === 1 ? 'friend' : 'friends'}</span>
        </div>
      </header>

      <section
        aria-hidden={screen !== 'world'}
        className={`page world-page${screen === 'world' ? '' : ' world-page-cached'}`}
        data-paused={screen !== 'world'}
      >
          <div className="world-intro">
            <div>
              <p className="eyebrow">A LITTLE WORLD TO WANDER</p>
              <h1>Dinosaur Valley</h1>
              <p className="intro-copy">A sunny place for your new dino friends.</p>
            </div>
            <button className="primary-button world-cta" onClick={() => changeScreen('picker')} type="button">
              <span className="button-sparkle" aria-hidden="true">✦</span>
              Color an animal
              <ArrowIcon />
            </button>
          </div>
          <div className="scene-slot">
            <div className="scene-card">
              <WorldScene
                creations={creations}
                ambient={ambient}
                evictedAmbientIds={evictedAmbientIds}
                leavingIds={leavingIds}
                onActorExited={onActorExited}
                paused={screen !== 'world'}
                narrow={narrow}
              />
              <div className="scene-label"><span className="scene-label-icon">✦</span><span>DINOSAUR VALLEY</span></div>
              <div className="world-actions-overlay">
                <button className="primary-button world-cta-overlay" onClick={() => changeScreen('picker')} type="button">
                  <span className="button-sparkle" aria-hidden="true">✦</span>
                  Color an animal
                  <ArrowIcon />
                </button>
              </div>
              <div className="scene-footer"><span>A gentle little world</span><span className="scene-friends"><span className="friend-dots"><i/><i/><i/></span>{roamingCount} friends roaming</span></div>
            </div>
          </div>
          <div className="world-note"><span className="note-leaf"><BrandMark /></span><p>Every animal you color gets to join the valley.</p><span className="note-stars" aria-hidden="true">✦ &nbsp; ✧</span></div>
      </section>

      {screen === 'picker' && (
        <section className="page picker-page">
          <div className="page-nav-row">
            <button className="back-link" onClick={() => changeScreen('world')} type="button"><BackIcon />Back to the valley</button>
          </div>
          <div className="picker-intro">
            <h1>Who will you color?</h1>
          </div>
          <div className="animal-choices">
            {ANIMALS.map((choice) => (
              <button className="animal-choice" key={choice.id} onClick={() => {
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
          <div className="page-nav-row">
            <button className="back-link" onClick={() => changeScreen('picker')} type="button"><BackIcon />Choose another dino</button>
          </div>
          <div className="coloring-heading">
            <div><p className="eyebrow">MAKE IT YOURS</p><h1>Color your {animal.name}</h1></div>
            <p className="color-tip"><span className="tip-star">✦</span>Draw anywhere. Your colors stay inside!</p>
          </div>
          <div className="coloring-workspace">
            <div className="editor-card">
              <div className="editor-topline"><span><span className="editor-dot" />{animal.name.toUpperCase()}</span><span className="stroke-note">One brush size · One-step undo</span></div>
              {editorAssets
                ? <ColoringCanvas animal={animal} derived={editorAssets} color={color} onRelease={releaseAnimal} />
                : <p className="editor-loading">Preparing your {animal.name}…</p>}
            </div>
            <div className="palette-panel">
              <div className="palette-copy"><strong>Pick a color</strong><span>Choose your favorite</span></div>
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
              <span className="palette-selected">{palette.find((swatch) => swatch.value === color)?.name}</span>
            </div>
          </div>
          <p className="coloring-footer">Your finished friend will come play in Dinosaur Valley.</p>
        </section>
      )}
    </main>
  )
}

export default App
