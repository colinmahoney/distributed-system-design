import { useState } from 'react'
import { RoomFields } from '../components/RoomFields'
import { RoomPlan } from '../components/RoomPlan'
import type { ScreenProps } from '../components/screenProps'
import { Segmented } from '../components/Segmented'
import { useCases } from '../data/useCases'
import { applyRecommendation, createSplEstimator, getConnectionOption, getProduct, getProducts, searchProducts } from '../services/calculations'
import type { Loudspeaker, LoudspeakerConnectionOption } from '../types'
import { readStored, writeStored } from '../utils/storage'
import { formatDifference, formatDistance } from '../utils/units'

const FAVORITES_KEY = 'dsd-favorite-models'

function readFavorites(): string[] {
  const stored = readStored<unknown>(FAVORITES_KEY, [])
  return Array.isArray(stored) ? stored.filter((item) => typeof item === 'string') : []
}

export function ExpertScreen(props: ScreenProps) {
  const { config, results, update, updateRequirements } = props
  const [search, setSearch] = useState('')
  const [onlyMeetsTarget, setOnlyMeetsTarget] = useState(false)
  const [favorites, setFavorites] = useState(readFavorites)

  const { recommendation, targetSplDb } = results
  const product = getProduct(config.productId)
  const selectedOption = getConnectionOption(product, config.connectionOption)
  const recommendedProduct = getProduct(recommendation.productId)
  const isModelOverride = config.productId !== recommendation.productId
  const isRecommended = !isModelOverride && config.connectionOption === recommendation.connectionOption

  const estimateSpl = createSplEstimator(config)
  const differenceFor = (option: LoudspeakerConnectionOption) => Number((estimateSpl(option) - targetSplDb).toFixed(1))
  const matches = searchProducts(getProducts(config.category), search)
    .filter((item) => !onlyMeetsTarget || item.options.some((option) => differenceFor(option) >= 0))
  const models = [
    ...matches.filter((item) => favorites.includes(item.id)),
    ...matches.filter((item) => !favorites.includes(item.id)),
  ]

  const toggleFavorite = (id: string) => {
    const next = favorites.includes(id) ? favorites.filter((item) => item !== id) : [...favorites, id]
    setFavorites(next)
    writeStored(FAVORITES_KEY, next)
  }

  const renderRow = (item: Loudspeaker) => {
    const isFavorite = favorites.includes(item.id)
    return (
      <tr key={item.id}>
        <th scope="row">
          <div className="model-cell">
            <button type="button" className="favorite" aria-label={`Favorite ${item.model}`} aria-pressed={isFavorite} onClick={() => toggleFavorite(item.id)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2-5.6-3.1L6.400 20l1.300-6.200L3 9.500l6.300-.700z" /></svg>
            </button>
            {item.model}
          </div>
        </th>
        <td>
          <div className="taps">
            {item.options.map((option) => {
              const difference = differenceFor(option)
              const isSuggested = item.id === recommendation.productId && option.label === recommendation.connectionOption
              return (
                <button key={option.label} type="button"
                  className={difference >= 0 ? 'tap meets' : 'tap'}
                  aria-pressed={item.id === config.productId && option.label === config.connectionOption}
                  aria-label={`${item.model}, ${option.label}, ${formatDifference(difference)} against target${isSuggested ? ', recommended' : ''}`}
                  onClick={() => update({
                    productId: item.id,
                    connectionOption: option.label,
                    manualModelOverride: true,
                    manualConnectionOverride: true,
                  })}>
                  <strong>{option.kind === 'direct' ? `${option.impedanceOhms} Ω` : `${option.watts} W`}</strong>
                  <span>{formatDifference(difference)}</span>
                  {option.label.includes('70V only') && <em>70V only</em>}
                  {isSuggested && <em>Recommended</em>}
                </button>
              )
            })}
          </div>
        </td>
      </tr>
    )
  }

  return (
    <main className="expert-screen">
      <div className="spec-bar">
        <RoomFields {...props} />
        <label className="field target-field">
          <span className="field-label">Use case and target SPL</span>
          <select value={config.useCaseId} onChange={(event) => updateRequirements({ useCaseId: event.target.value })}>
            {useCases.map((item) => <option key={item.id} value={item.id}>{item.name}, {item.targetSplDb} dB</option>)}
          </select>
        </label>
        <div className="field">
          <span className="field-label">Mounting</span>
          <Segmented label="Mounting" value={config.category}
            onChange={(category) => { if (category !== config.category) { setSearch(''); updateRequirements({ category }) } }}
            options={[{ value: 'ceiling', label: 'Ceiling' }, { value: 'pendant', label: 'Pendant' }]} />
        </div>
      </div>
      <div className="expert-body">
        <section className="model-panel" aria-label="Models and taps">
          <div className="model-filters">
            <label className="field">
              <span className="field-label">Search models</span>
              <input type="search" placeholder="Type a model name" value={search} onChange={(event) => setSearch(event.target.value)} />
            </label>
            <label className="check-row">
              <input type="checkbox" checked={onlyMeetsTarget} onChange={(event) => setOnlyMeetsTarget(event.target.checked)} />
              Meets target only
            </label>
          </div>
          <p className="muted"><strong>{models.length} {models.length === 1 ? 'model' : 'models'}.</strong> Each button is a tap or direct connection, with its level against target. Orange meets it.</p>
          <div className="model-table" tabIndex={0} role="region" aria-label="Model list">
            {models.length > 0
              ? <table><thead><tr><th scope="col">Model</th><th scope="col">Tap / direct impedance</th></tr></thead><tbody>{models.map(renderRow)}</tbody></table>
              : <p className="empty">No models match. Clear the search{onlyMeetsTarget && ' or turn off “Meets target only”'}.</p>}
          </div>
        </section>
        <section className="design-panel" aria-label="Current design">
          <div className="selection">
            <div>
              <h1>{product.model} {isModelOverride && <span className="tag">Override</span>}</h1>
              <p>{config.connectionOption} {!isRecommended && !isModelOverride && <span className="tag">Override</span>}</p>
              <p className="muted">
                {isRecommended ? 'This is the recommended model and tap.' : `Recommended: ${recommendedProduct.model}, ${recommendation.connectionOption}`}
                {!recommendation.meetsTarget && ' No listed tap reaches this target, so this is the closest.'}
              </p>
            </div>
            <button type="button" className="secondary-button" disabled={isRecommended && !config.manualModelOverride}
              onClick={() => update(applyRecommendation(config))}>Restore recommendation</button>
          </div>
          <dl className="metrics">
            <div><dt>Target SPL</dt><dd>{targetSplDb} dB</dd></div>
            <div><dt>Estimated SPL</dt><dd>{results.estimatedSplDb} dB</dd></div>
            <div className={results.meetsTarget ? 'meets' : 'misses'}>
              <dt>{results.meetsTarget ? 'Target met' : 'Target not met'}</dt><dd>{formatDifference(results.differenceDb)}</dd>
            </div>
          </dl>
          <div className="plan-controls">
            <Segmented label="Arrangement" value={config.arrangement} onChange={(arrangement) => update({ arrangement })}
              options={[{ value: 'square', label: 'Square' }, { value: 'hexagonal', label: 'Hexagonal' }]} />
            <label className="check-row">
              <input type="checkbox" checked={config.showCoverage} onChange={(event) => update({ showCoverage: event.target.checked })} />
              Show coverage
            </label>
          </div>
          <RoomPlan config={config} results={results} showCoverage={config.showCoverage} showMeasurements />
          <dl className="details">
            <dt>Quantity</dt><dd>{results.quantity}</dd>
            <dt>Spacing</dt><dd>{formatDistance(results.spacingX, config.units)} × {formatDistance(results.spacingY, config.units)}</dd>
            <dt>Total transformer load</dt>
            <dd>{results.transformerLoadWatts === null
              ? 'Not applicable (direct input)'
              : `${results.quantity} × ${selectedOption.watts} W = ${results.transformerLoadWatts} W`}</dd>
          </dl>
          <p className="muted small">Demonstration results only. Levels are estimated from wattage, not each model’s sensitivity or coverage, and have not been validated.</p>
        </section>
      </div>
    </main>
  )
}
