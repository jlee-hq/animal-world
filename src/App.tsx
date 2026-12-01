import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { ColoringCanvas } from './ColoringCanvas'
import { ANIMALS, getAnimal, loadAnimal, prepareAmbientAssets, type AnimalId, type Creation, type DerivedAnimal, type RasterPartImage } from './animals'
import { WorldScene } from './WorldScene'
import './App.css'

type Screen = 'world' | 'picker' | 'color'

const palette = [
  { name: 'Sunshine', value: '#f5c94f' },
  { name: 'Coral', value: '#ed7963' },
  { name: 'Leaf', value: '#6b9d6d' },
  { name: 'Sky', value: '#63a9c6' },
  { name: 'Berry', value: '#b277a6' },
  { name: 'Peach', value: '#edaa79' },
  { name: 'Ocean', value: '#4f7f9d' },
  { name: 'Lilac', value: '#8d83b4' },
]

const animalTaglines: Record<AnimalId, string> = {
  triceratops: 'Big frill. Kind heart.',
  stegosaurus: 'Spiky tail. Gentle soul.',
  brachiosaurus: 'Long neck. Head in the clouds.',
  velociraptor: 'Quick feet. Big grin.',
  trex: 'Tiny arms. Big smile.',
  pteranodon: 'Wide wings. Sky explorer.',
}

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
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 599px)').matches)
  const [editorAssets, setEditorAssets] = useState<DerivedAnimal | null>(null)
  const ambient = useMemo(() => prepareAmbientAssets(!narrow), [narrow])
  const animal = getAnimal(selectedAnimalId)
  const ambientCount = ambient.filter((friend) => !narrow || friend.animalId !== 'trex').length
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
    setCreations((previous) => [...previous, { id: crypto.randomUUID(), animalId, parts }])
    changeScreen('world')
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={() => changeScreen('world')} type="button" aria-label="Little Wild home">
          <BrandMark />
          <span>little wild</span>
        </button>
        <div className="topbar-center"><span className="status-dot" />Little Wild</div>
        <div className="topbar-right"><span className="session-count">{creations.length} {creations.length === 1 ? 'friend' : 'friends'}</span></div>
      </header>

      {screen === 'world' && (
        <section className="page world-page">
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
          <div className="scene-card">
            <WorldScene creations={creations} ambient={ambient} />
            <div className="scene-label"><span className="scene-label-icon">✦</span><span>DINOSAUR VALLEY</span></div>
          <div className="scene-footer"><span>A gentle little world</span><span className="scene-friends"><span className="friend-dots"><i/><i/><i/></span>{creations.length + ambientCount} friends roaming</span></div>
        </div>
          <div className="world-note"><span className="note-leaf"><BrandMark /></span><p>Every animal you color gets to join the valley.</p><span className="note-stars" aria-hidden="true">✦ &nbsp; ✧</span></div>
        </section>
      )}

      {screen === 'picker' && (
        <section className="page picker-page">
          <button className="back-link" onClick={() => changeScreen('world')} type="button"><BackIcon />Back to the valley</button>
          <div className="picker-intro">
            <p className="eyebrow">YOUR FIRST LITTLE FRIEND</p>
            <h1>Who will you color?</h1>
            <p>Pick a friend and make it yours.</p>
          </div>
          <div className="animal-choices">
            {ANIMALS.map((choice) => (
              <button className="animal-choice" key={choice.id} onClick={() => {
                setSelectedAnimalId(choice.id)
                changeScreen('color')
                }} type="button">
                <span className="choice-art"><img alt="" src={choice.thumb} /></span>
                <span className="choice-info"><span className="choice-label">READY TO COLOR</span><strong>{choice.name}</strong><span>{animalTaglines[choice.id]}</span></span>
                <span className="choice-arrow"><ArrowIcon /></span>
              </button>
            ))}
          </div>
        </section>
      )}

      {screen === 'color' && (
        <section className="page coloring-page">
          <button className="back-link" onClick={() => changeScreen('picker')} type="button"><BackIcon />Choose another dino</button>
          <div className="coloring-heading">
            <div><p className="eyebrow">MAKE IT YOURS</p><h1>Color your {animal.name}</h1></div>
            <p className="color-tip"><span className="tip-star">✦</span>Draw anywhere. Your colors stay inside!</p>
          </div>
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
          <p className="coloring-footer">Your finished friend will come play in Dinosaur Valley.</p>
        </section>
      )}
    </main>
  )
}

export default App
