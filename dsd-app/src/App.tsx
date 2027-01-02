import { useMemo, useState } from 'react'
import './App.css'
import jblProfessionalLogo from './assets/jbl-professional-logo.png'
import { Segmented } from './components/Segmented'
import { useCases } from './data/useCases'
import { ExpertScreen } from './screens/ExpertScreen'
import { GuidedScreen } from './screens/GuidedScreen'
import { StartScreen, type Route } from './screens/StartScreen'
import { applyRecommendation, calculateResults, getProduct, getProducts } from './services/calculations'
import { exportPdf } from './services/pdf'
import type { DesignConfiguration } from './types'
import { readStored, writeStored } from './utils/storage'

const ROUTE_KEY = 'dsd-start-route'
const localDate = () => new Date().toISOString().slice(0, 10)

const createInitialConfig = () => applyRecommendation({
  project: { name: 'Conference Room Concept', date: localDate() },
  units: 'imperial',
  room: {
    lengthMeters: 7.3152,
    widthMeters: 7.3152,
    ceilingHeightMeters: 2.7432,
    pendantHeightMeters: 2.7432,
    listenerHeightMeters: 1.2192,
  },
  category: 'ceiling',
  useCaseId: 'background',
  customTargetDb: null,
  productId: getProducts('ceiling')[0].id,
  connectionOption: '',
  arrangement: 'square',
  customDensity: null,
  customPreset: false,
  peopleAlongWalls: false,
  showCoverage: true,
  manualModelOverride: false,
  manualConnectionOverride: false,
})

function readRoute(): Route | null {
  const stored = readStored<unknown>(ROUTE_KEY, null)
  return stored === 'guided' || stored === 'expert' ? stored : null
}

function App() {
  const [route, setRoute] = useState<Route | null>(readRoute)
  const [remember, setRemember] = useState(() => readRoute() !== null)
  const [guidedStep, setGuidedStep] = useState(0)
  const [config, setConfig] = useState<DesignConfiguration>(createInitialConfig)
  const results = useMemo(() => calculateResults(config), [config])

  /** For choices that leave the speaker alone: names, units, placement near the walls, or the speaker itself. */
  const update = (patch: Partial<DesignConfiguration>) => setConfig((current) => ({ ...current, ...patch }))

  /** For room, use, mounting and layout changes. The speaker follows the recommendation unless the user picked their own model. */
  const updateRequirements = (patch: Partial<DesignConfiguration>) => setConfig((current) => {
    const next = { ...current, ...patch }
    return next.manualModelOverride && next.category === current.category ? next : applyRecommendation(next)
  })

  const chooseRoute = (next: Route) => {
    writeStored(ROUTE_KEY, remember ? next : null)
    if (next === 'guided') {
      // "Describe my room" starts a new design. The Guided / Expert switch in the header keeps the current one.
      setGuidedStep(0)
      setConfig(createInitialConfig())
    }
    setRoute(next)
  }

  const runExport = () => exportPdf(
    config,
    results,
    getProduct(config.productId),
    useCases.find((item) => item.id === config.useCaseId) ?? useCases[0],
    route ?? 'expert',
  )
  const screenProps = { config, results, update, updateRequirements }

  return (
    <div className="app-shell">
      <header className="topbar">
        <button type="button" className="brand-button" onClick={() => setRoute(null)} aria-label="Back to start screen">
          <img src={jblProfessionalLogo} alt="" />
        </button>
        <span className="brand-name">Distributed System Design</span>
        {route && (
          <div className="project-fields">
            <input className="project-name" aria-label="Project name" placeholder="Project name" value={config.project.name}
              onChange={(event) => update({ project: { ...config.project, name: event.target.value } })} />
            <input type="date" aria-label="Project date" value={config.project.date}
              onChange={(event) => update({ project: { ...config.project, date: event.target.value } })} />
          </div>
        )}
        {route && (
          <div className="header-actions">
            <Segmented label="Mode" value={route} onChange={setRoute} onDark
              options={[{ value: 'guided', label: 'Guided' }, { value: 'expert', label: 'Expert' }]} />
            <button type="button" className="primary-button" disabled={!results.hasSpeaker} onClick={runExport}>Export PDF</button>
          </div>
        )}
      </header>
      {route === null && <StartScreen remember={remember} onRememberChange={setRemember} onChoose={chooseRoute} />}
      {route === 'guided' && <GuidedScreen {...screenProps} step={guidedStep} onStepChange={setGuidedStep} />}
      {route === 'expert' && <ExpertScreen {...screenProps} />}
    </div>
  )
}

export default App
