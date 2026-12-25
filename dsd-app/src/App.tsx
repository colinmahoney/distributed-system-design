import { useMemo, useState, type ReactNode } from 'react'
import './App.css'
import jblProfessionalLogo from './assets/jbl-professional-logo.png'
import { useCases } from './data/useCases'
import { calculateResults, getConnectionOption, getInitialSpeakerChoice, getProduct, getProducts, searchProducts } from './services/calculations'
import { exportPdf } from './services/pdf'
import type { Arrangement, DesignConfiguration, LoudspeakerCategory, LoudspeakerPosition, UnitSystem } from './types'
import { feetInchesToMeters, formatMetersAsImperial, metersToFeetInches } from './utils/units'

const localDate = () => new Date().toISOString().slice(0, 10)
const initialCeilingSpeaker = getInitialSpeakerChoice('ceiling')

function formatDistance(meters: number, units: UnitSystem) {
  return units === 'imperial' ? formatMetersAsImperial(meters) : `${meters.toFixed(2)} m`
}

function closestSpeakerPair(firstRow: LoudspeakerPosition[], secondRow: LoudspeakerPosition[]) {
  let closest: { from: LoudspeakerPosition; to: LoudspeakerPosition; distance: number } | undefined
  for (const from of firstRow) {
    for (const to of secondRow) {
      const distance = Math.hypot(to.x - from.x, to.y - from.y)
      if (!closest || distance < closest.distance) closest = { from, to, distance }
    }
  }
  return closest
}

function Section({ title, children, defaultOpen = true }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  return (
    <details className="panel-section" open={defaultOpen}>
      <summary>{title}</summary>
      <div className="section-content">{children}</div>
    </details>
  )
}

function ImperialDimension({ label, value, onChange }: { label: string; value: number; onChange: (meters: number) => void }) {
  const imperial = metersToFeetInches(value)
  return (
    <label className="field">
      <span>{label}</span>
      <div className="dimension-row">
        <input
          aria-label={`${label} feet`}
          type="number"
          min="0"
          value={imperial.feet}
          onChange={(event) => {
            const feet = Number(event.target.value)
            const meters = feetInchesToMeters(feet, imperial.inches)
            if (Number.isFinite(meters)) onChange(meters)
          }}
        />
        <span>ft</span>
        <input
          aria-label={`${label} inches`}
          type="number"
          min="0"
          max="11.99"
          step="0.1"
          value={imperial.inches}
          onChange={(event) => {
            const inches = Number(event.target.value)
            if (inches >= 0 && inches < 12) {
              const meters = feetInchesToMeters(imperial.feet, inches)
              if (Number.isFinite(meters)) onChange(meters)
            }
          }}
        />
        <span>in</span>
      </div>
    </label>
  )
}

function MetricDimension({ label, value, onChange }: { label: string; value: number; onChange: (meters: number) => void }) {
  return (
    <label className="field">
      <span>{label}</span>
      <div className="unit-input">
        <input type="number" min="0" step="0.01" value={value.toFixed(2)} onChange={(event) => {
          const next = Number(event.target.value)
          if (next >= 0) onChange(next)
        }} />
        <span>m</span>
      </div>
    </label>
  )
}

function Dimension({ units, label, value, onChange }: { units: UnitSystem; label: string; value: number; onChange: (meters: number) => void }) {
  return units === 'imperial'
    ? <ImperialDimension label={label} value={value} onChange={onChange} />
    : <MetricDimension label={label} value={value} onChange={onChange} />
}

function App() {
  const [modelSearch, setModelSearch] = useState('')
  const [config, setConfig] = useState<DesignConfiguration>({
    project: { name: 'Conference Room Concept', date: localDate() },
    units: 'imperial',
    room: {
      lengthMeters: 7.3152,
      widthMeters: 7.3152,
      ceilingHeightMeters: 2.7432,
      pendantHeightMeters: 2.7432,
    },
    category: 'ceiling',
    useCaseId: 'background',
    productId: initialCeilingSpeaker.product.id,
    connectionOption: initialCeilingSpeaker.option.label,
    arrangement: 'square',
    showCoverage: true,
    manualModelOverride: false,
    manualConnectionOverride: false,
  })

  const results = useMemo(() => calculateResults(config), [config])
  const product = getProduct(config.productId)
  const connectionOption = getConnectionOption(product, config.connectionOption)
  const useCase = useCases.find((item) => item.id === config.useCaseId) ?? useCases[0]
  const categoryProducts = getProducts(config.category)
  const matchingProducts = searchProducts(categoryProducts, modelSearch)
  const visibleProducts = matchingProducts.some((item) => item.id === config.productId)
    ? matchingProducts
    : [product, ...matchingProducts]

  const setRoomMeter = (key: 'lengthMeters' | 'widthMeters' | 'ceilingHeightMeters' | 'pendantHeightMeters', value: number) => {
    setConfig((current) => ({ ...current, room: { ...current.room, [key]: value } }))
  }

  const switchUnits = (units: UnitSystem) => setConfig((current) => ({ ...current, units }))

  const setCategory = (category: LoudspeakerCategory) => {
    setModelSearch('')
    setConfig((current) => {
      const { product: first, option } = getInitialSpeakerChoice(category)
      return {
        ...current,
        category,
        productId: first.id,
        connectionOption: option.label,
        manualModelOverride: false,
        manualConnectionOverride: false,
      }
    })
  }

  const restoreRecommendation = () => {
    setConfig((current) => {
      const recommendation = calculateResults(current).recommendation
      return {
        ...current,
        productId: recommendation.productId,
        connectionOption: recommendation.connectionOption,
        manualModelOverride: false,
        manualConnectionOverride: false,
      }
    })
  }

  const diagramWidth = 600
  const diagramHeight = 500
  const scale = Math.min(
    (diagramWidth - 100) / config.room.widthMeters,
    (diagramHeight - 100) / config.room.lengthMeters,
  )
  const roomWidth = config.room.widthMeters * scale
  const roomHeight = config.room.lengthMeters * scale
  const roomX = (diagramWidth - roomWidth) / 2
  const roomY = (diagramHeight - roomHeight) / 2
  const firstRow = results.positions.filter((position) => position.row === 0)
  const speakerRows = Array.from(new Set(results.positions.map((position) => position.row)))
    .sort((a, b) => a - b)
    .map((row) => results.positions.filter((position) => position.row === row))
  const horizontalSegments = firstRow.length > 0
    ? [
        { start: 0, end: firstRow[0].x, distance: firstRow[0].x, kind: 'W', anchor: firstRow[0] },
        ...firstRow.slice(1).map((position, index) => ({
          start: firstRow[index].x,
          end: position.x,
          distance: position.x - firstRow[index].x,
          kind: 'S',
        })),
        {
          start: firstRow[firstRow.length - 1].x,
          end: config.room.widthMeters,
          distance: config.room.widthMeters - firstRow[firstRow.length - 1].x,
          kind: 'W',
          anchor: firstRow[firstRow.length - 1],
        },
      ]
    : []
  const verticalSegments = speakerRows.length > 0
    ? [
        { start: 0, end: speakerRows[0][0].y, distance: speakerRows[0][0].y, kind: 'W', anchor: speakerRows[0][0] },
        ...speakerRows.slice(1).map((row, index) => closestSpeakerPair(speakerRows[index], row))
          .filter((pair): pair is NonNullable<typeof pair> => pair !== undefined)
          .map((pair) => ({ ...pair, kind: 'S' })),
        {
          start: speakerRows[speakerRows.length - 1][0].y,
          end: config.room.lengthMeters,
          distance: config.room.lengthMeters - speakerRows[speakerRows.length - 1][0].y,
          kind: 'W',
          anchor: speakerRows[speakerRows.length - 1][0],
        },
      ]
    : []

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-lockup">
          <img className="brand-logo" src={jblProfessionalLogo} alt="JBL Professional" />
          <div>
            <span>DISTRIBUTED SYSTEM DESIGN</span>
          </div>
        </div>
        <div className="header-actions">
          <span className="demo-badge">PROTOTYPE</span>
          <button className="export-button" onClick={() => exportPdf(config, results, product, useCase)}>
            Export PDF
          </button>
        </div>
      </header>

      <main className="workspace">
        <aside className="config-panel">
          <Section title="Project Information">
            <label className="field">
              <span>Project name</span>
              <input value={config.project.name} onChange={(event) => setConfig((current) => ({
                ...current,
                project: { ...current.project, name: event.target.value },
              }))} />
            </label>
            <label className="field">
              <span>Project date</span>
              <input type="date" value={config.project.date} onChange={(event) => setConfig((current) => ({
                ...current,
                project: { ...current.project, date: event.target.value },
              }))} />
            </label>
          </Section>

          <Section title="Room Dimensions">
            <div className="segmented">
              <button className={config.units === 'imperial' ? 'active' : ''} onClick={() => switchUnits('imperial')}>Imperial</button>
              <button className={config.units === 'metric' ? 'active' : ''} onClick={() => switchUnits('metric')}>Metric</button>
            </div>
            <Dimension units={config.units} label="Room length" value={config.room.lengthMeters} onChange={(value) => setRoomMeter('lengthMeters', value)} />
            <Dimension units={config.units} label="Room width" value={config.room.widthMeters} onChange={(value) => setRoomMeter('widthMeters', value)} />
            <Dimension
              units={config.units}
              label={config.category === 'ceiling' ? 'Ceiling Height' : 'Speaker Height'}
              value={config.category === 'ceiling' ? config.room.ceilingHeightMeters : config.room.pendantHeightMeters}
              onChange={(value) => setRoomMeter(config.category === 'ceiling' ? 'ceilingHeightMeters' : 'pendantHeightMeters', value)}
            />
          </Section>

          <Section title="Application / Use Case">
            <div className="use-case-list">
              {useCases.map((item) => (
                <button
                  key={item.id}
                  className={config.useCaseId === item.id ? 'selected' : ''}
                  onClick={() => setConfig((current) => ({ ...current, useCaseId: item.id }))}
                >
                  <span>{item.name}</span>
                  <strong>{item.targetSplDb} dB</strong>
                </button>
              ))}
            </div>
          </Section>

          <Section title="Loudspeaker Selection">
            <div className="category-toggle">
              <button className={config.category === 'ceiling' ? 'active' : ''} onClick={() => setCategory('ceiling')}>Ceiling</button>
              <button className={config.category === 'pendant' ? 'active' : ''} onClick={() => setCategory('pendant')}>Pendant</button>
            </div>
            <label className="field">
              <span>Search models ({matchingProducts.length} matches)</span>
              <input type="search" aria-label="Search speaker models" placeholder="Type a model name"
                value={modelSearch} onChange={(event) => setModelSearch(event.target.value)} />
            </label>
            <label className="field">
              <span>Model ({categoryProducts.length} available)</span>
              <select aria-label="Speaker model" value={config.productId} onChange={(event) => {
                const selected = categoryProducts.find((item) => item.id === event.target.value)
                if (selected) setConfig((current) => ({
                  ...current,
                  productId: selected.id,
                  connectionOption: (selected.options.find((option) => option.kind === 'transformer') ?? selected.options[0]).label,
                  manualModelOverride: true,
                  manualConnectionOverride: false,
                }))
              }}>
                {visibleProducts.map((item) => <option key={item.id} value={item.id}>{item.model}</option>)}
              </select>
            </label>
            <div className="product-meta">
              <strong>{product.category === 'ceiling' ? 'Ceiling' : 'Pendant'} loudspeaker</strong>
              <span>{product.options.length} source-listed connection options</span>
            </div>
            <label className="field">
              <span>Tap / direct impedance</span>
              <select value={config.connectionOption} onChange={(event) => setConfig((current) => ({
                ...current,
                connectionOption: event.target.value,
                manualConnectionOverride: true,
              }))}>
                {product.options.map((option) => <option key={option.label} value={option.label}>{option.label}</option>)}
              </select>
            </label>
          </Section>

          <Section title="Layout Preferences">
            <div className="arrangement-options">
              {(['square', 'hexagonal'] as Arrangement[]).map((arrangement) => (
                <label key={arrangement} className={config.arrangement === arrangement ? 'selected' : ''}>
                  <input type="radio" name="arrangement" checked={config.arrangement === arrangement}
                    onChange={() => setConfig((current) => ({ ...current, arrangement }))} />
                  <span>{arrangement === 'square' ? 'Square' : 'Hexagonal'}</span>
                </label>
              ))}
            </div>
            <label className="toggle-row">
              <span>Show Coverage</span>
              <input type="checkbox" checked={config.showCoverage}
                onChange={(event) => setConfig((current) => ({ ...current, showCoverage: event.target.checked }))} />
            </label>
          </Section>
        </aside>

        <section className="visualization-panel">
          <div className="visualization-header">
            <div>
              <span className="eyebrow">ROOM VISUALIZATION</span>
              <h1>{config.project.name || 'Untitled Project'}</h1>
            </div>
            <div className="room-summary">
              <strong>{config.units === 'imperial'
                ? `${formatMetersAsImperial(config.room.lengthMeters)} × ${formatMetersAsImperial(config.room.widthMeters)}`
                : `${config.room.lengthMeters.toFixed(2)} m × ${config.room.widthMeters.toFixed(2)} m`}</strong>
              <span>{results.quantity} loudspeakers • {config.arrangement}</span>
            </div>
          </div>
          <div className="svg-frame">
            <svg viewBox={`0 0 ${diagramWidth} ${diagramHeight}`} role="img" aria-label="Top-down room loudspeaker layout">
              <rect x={roomX} y={roomY} width={roomWidth} height={roomHeight} fill="#fff" />
              {config.showCoverage && results.positions.map((position, index) => (
                <circle
                  key={`coverage-${index}`}
                  cx={roomX + position.x * scale}
                  cy={roomY + position.y * scale}
                  r={results.coverageRadiusMeters * scale}
                  fill="#ff7618"
                  fillOpacity="0.12"
                  stroke="#ff7618"
                  strokeOpacity="0.35"
                  strokeWidth="1.5"
                />
              ))}
              <rect x={roomX} y={roomY} width={roomWidth} height={roomHeight} fill="none" stroke="#242424" strokeWidth="3" />
              {results.positions.map((position, index) => (
                <g key={index}>
                  <circle cx={roomX + position.x * scale} cy={roomY + position.y * scale} r="8" fill="#ff7618" stroke="#fff" strokeWidth="2" />
                  <circle cx={roomX + position.x * scale} cy={roomY + position.y * scale} r="2.5" fill="#242424" />
                </g>
              ))}
              <g className="layout-measurements" aria-label="Wall offsets and speaker spacing">
                {horizontalSegments.map((segment, index) => {
                  const isSpacing = segment.kind === 'S'
                  const y = 'anchor' in segment
                    ? roomY + segment.anchor.y * scale
                    : roomY + firstRow[0].y * scale - 16
                  const x1 = roomX + segment.start * scale
                  const x2 = roomX + segment.end * scale
                  return (
                    <g key={`horizontal-${index}`}>
                      {isSpacing && (
                        <>
                          <line x1={x1} y1={roomY + firstRow[0].y * scale} x2={x1} y2={y} />
                          <line x1={x2} y1={roomY + firstRow[0].y * scale} x2={x2} y2={y} />
                        </>
                      )}
                      <line x1={x1} y1={y} x2={x2} y2={y} />
                      <line x1={x1} y1={y - 4} x2={x1} y2={y + 4} />
                      <line x1={x2} y1={y - 4} x2={x2} y2={y + 4} />
                      <text x={(x1 + x2) / 2} y={y - 5} textAnchor="middle" paintOrder="stroke">
                        {formatDistance(segment.distance, config.units)}
                      </text>
                    </g>
                  )
                })}
                {verticalSegments.map((segment, index) => {
                  if ('from' in segment) {
                    const x1 = roomX + segment.from.x * scale
                    const y1 = roomY + segment.from.y * scale
                    const x2 = roomX + segment.to.x * scale
                    const y2 = roomY + segment.to.y * scale
                    const dx = x2 - x1
                    const dy = y2 - y1
                    const length = Math.hypot(dx, dy)
                    const offsetX = -dy / length * 18
                    const offsetY = dx / length * 18
                    const mx = (x1 + x2) / 2 + offsetX
                    const my = (y1 + y2) / 2 + offsetY
                    let angle = Math.atan2(dy, dx) * 180 / Math.PI
                    if (angle > 90) angle -= 180
                    return (
                      <g key={`vertical-${index}`}>
                        <line x1={x1} y1={y1} x2={x1 + offsetX} y2={y1 + offsetY} />
                        <line x1={x2} y1={y2} x2={x2 + offsetX} y2={y2 + offsetY} />
                        <line x1={x1 + offsetX} y1={y1 + offsetY} x2={x2 + offsetX} y2={y2 + offsetY} />
                        <text x={mx} y={my} textAnchor="middle" transform={`rotate(${angle} ${mx} ${my})`} paintOrder="stroke">
                          {formatDistance(segment.distance, config.units)}
                        </text>
                      </g>
                    )
                  }
                  const y1 = roomY + segment.start * scale
                  const y2 = roomY + segment.end * scale
                  const midY = (y1 + y2) / 2
                  const x = roomX + segment.anchor.x * scale
                  return (
                    <g key={`vertical-${index}`}>
                      <line x1={x} y1={y1} x2={x} y2={y2} />
                      <line x1={x - 4} y1={y1} x2={x + 4} y2={y1} />
                      <line x1={x - 4} y1={y2} x2={x + 4} y2={y2} />
                      <text x={x + 8} y={midY} textAnchor="middle" transform={`rotate(-90 ${x + 8} ${midY})`} paintOrder="stroke">
                        {formatDistance(segment.distance, config.units)}
                      </text>
                    </g>
                  )
                })}
              </g>
              <line x1={roomX} y1={roomY - 24} x2={roomX + roomWidth} y2={roomY - 24} stroke="#777" strokeWidth="1" />
              <line x1={roomX} y1={roomY - 31} x2={roomX} y2={roomY - 17} stroke="#777" />
              <line x1={roomX + roomWidth} y1={roomY - 31} x2={roomX + roomWidth} y2={roomY - 17} stroke="#777" />
              <text x={roomX + roomWidth / 2} y={roomY - 32} textAnchor="middle" className="dimension-label">
                {config.units === 'imperial'
                  ? formatMetersAsImperial(config.room.widthMeters)
                  : `${config.room.widthMeters.toFixed(2)} m`}
              </text>
              <line x1={roomX - 24} y1={roomY} x2={roomX - 24} y2={roomY + roomHeight} stroke="#777" strokeWidth="1" />
              <line x1={roomX - 31} y1={roomY} x2={roomX - 17} y2={roomY} stroke="#777" />
              <line x1={roomX - 31} y1={roomY + roomHeight} x2={roomX - 17} y2={roomY + roomHeight} stroke="#777" />
              <text x={roomX - 38} y={roomY + roomHeight / 2} textAnchor="middle" transform={`rotate(-90 ${roomX - 38} ${roomY + roomHeight / 2})`} className="dimension-label">
                {config.units === 'imperial'
                  ? formatMetersAsImperial(config.room.lengthMeters)
                  : `${config.room.lengthMeters.toFixed(2)} m`}
              </text>
            </svg>
          </div>
          <div className="visualization-footer">
            <span><i className="legend-dot" /> Loudspeaker</span>
            {config.showCoverage && <span><i className="legend-circle" /> Illustrative coverage</span>}
            <span className="spacing-note">Spacing {results.spacingX.toFixed(2)} m × {results.spacingY.toFixed(2)} m</span>
          </div>
        </section>

        <aside className="results-panel">
          <div className="results-title">
            <span className="eyebrow">DESIGN RESULTS</span>
            <h2>Configuration</h2>
          </div>

          <section className="result-section">
            <h3>Recommended Configuration</h3>
            <dl>
              <dt>Recommended model</dt>
              <dd>{getProduct(results.recommendation.productId).model}</dd>
              <dt>Current model</dt>
              <dd>{product.model} {config.manualModelOverride && <em>Override</em>}</dd>
              <dt>Tap / impedance</dt>
              <dd>{connectionOption.label} {config.manualConnectionOverride && <em>Override</em>}</dd>
              <dt>Quantity</dt>
              <dd>{results.quantity}</dd>
            </dl>
            <button className="restore-button" onClick={restoreRecommendation}>Restore Recommendation</button>
          </section>

          <section className="result-section">
            <h3>Acoustic Performance</h3>
            <div className="metric-grid">
              <div><span>Target SPL</span><strong>{results.targetSplDb} dB</strong></div>
              <div><span>Estimated SPL</span><strong>{results.estimatedSplDb} dB</strong></div>
            </div>
            <div className={`compliance ${results.meetsTarget ? 'meets' : 'misses'}`}>
              <span>{results.meetsTarget ? 'Illustrative target met' : 'Illustrative target not met'}</span>
              <strong>{results.differenceDb >= 0 ? '+' : ''}{results.differenceDb} dB</strong>
            </div>
          </section>

          <section className="result-section">
            <h3>Installation Details</h3>
            <dl>
              <dt>Arrangement</dt>
              <dd className="capitalize">{config.arrangement}</dd>
              <dt>Spacing</dt>
              <dd>{config.units === 'imperial'
                ? `${formatMetersAsImperial(results.spacingX)} × ${formatMetersAsImperial(results.spacingY)}`
                : `${results.spacingX.toFixed(2)} m × ${results.spacingY.toFixed(2)} m`}</dd>
              <dt>Total transformer load</dt>
              <dd>{results.transformerLoadWatts === null
                ? 'Not applicable — direct input'
                : `${results.quantity} × ${connectionOption.watts} W = ${results.transformerLoadWatts} W`}</dd>
            </dl>
          </section>
          <div className="demo-disclaimer">
            Demonstration results only. Acoustic calculations and loudspeaker specifications have not been validated.
          </div>
        </aside>
      </main>
    </div>
  )
}

export default App
