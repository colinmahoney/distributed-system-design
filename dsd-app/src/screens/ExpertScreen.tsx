import { Fragment, useState } from 'react'
import { NumberInput } from '../components/NumberInput'
import { HeightField, ListenerField, RoomFields } from '../components/RoomFields'
import { RoomPlan } from '../components/RoomPlan'
import type { ScreenProps } from '../components/screenProps'
import { Segmented } from '../components/Segmented'
import { useCases } from '../data/useCases'
import { applyRecommendation, createQuantityEstimator, createSplEstimator, getConnectionOption, getDensity, getProduct, getProducts, searchProducts } from '../services/calculations'
import { densityNames, measureRows } from '../services/layout'
import { groupModels, modelFamily, type ModelGroup, SUITED_RANGE_DB, suitsTarget } from '../services/modelGroups'
import type { CalculationResults, Density, DesignConfiguration, Loudspeaker, LoudspeakerConnectionOption } from '../types'
import { readStored, writeStored } from '../utils/storage'
import { describeWalls, formatDifference, formatDistance, formatRounded } from '../utils/units'

const MIN_TARGET_DB = 50
const MAX_TARGET_DB = 115
// Short lists open every group, so there is nothing left to click.
const SHORT_LIST = 12
const FAVORITES_KEY = 'dsd-favorite-models'
const statusNames = { limited: 'Limited availability', discontinued: 'Discontinued' }

function readFavorites(): string[] {
  const stored = readStored<unknown>(FAVORITES_KEY, [])
  return Array.isArray(stored) ? stored.filter((item) => typeof item === 'string') : []
}

/** The same measurements as the plan, for rooms where the labels do not all fit. */
function describeRows(results: CalculationResults, { room, units }: DesignConfiguration): [string, string][] {
  const [first, second] = measureRows(results)
  const side = results.rowsAlong === 'width' ? `Width (${formatDistance(room.widthMeters, units)})` : `Length (${formatDistance(room.lengthMeters, units)})`
  const rows: [string, number | null][] = results.staggered && second ? [
    ['Wall to row 1', first.toRow],
    ['Row 1: wall to first speaker', first.wallToFirstSpeaker],
    ['Row 1: speaker to speaker', first.betweenSpeakers],
    ['Row 1 to row 2', second.toRow],
    ['Row 2: wall to first speaker', second.wallToFirstSpeaker],
    ['Row 2: speaker to speaker', second.betweenSpeakers],
  ] : [
    ['Wall to row 1', first.toRow],
    ['Wall to first speaker', first.wallToFirstSpeaker],
    ['Speaker to speaker', first.betweenSpeakers],
    ['Row to row', second && second.toRow],
  ]
  return [['Rows run along', side], ...rows.flatMap(([label, meters]): [string, string][] => meters === null ? [] : [[label, formatRounded(meters, units)]])]
}

export function ExpertScreen(props: ScreenProps) {
  const { config, results, update, updateRequirements } = props
  const [search, setSearch] = useState('')
  const [showAll, setShowAll] = useState(false)
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({})
  const [favorites, setFavorites] = useState(readFavorites)

  const { recommendation, targetSplDb } = results
  const product = getProduct(config.productId)
  const selectedOption = getConnectionOption(product, config.connectionOption)
  const rowDetails = describeRows(results, config)
  const recommendedProduct = getProduct(recommendation.productId)
  const isModelOverride = config.productId !== recommendation.productId
  const isRecommended = !isModelOverride && config.connectionOption === recommendation.connectionOption

  const estimateSpl = createSplEstimator(config)
  const estimateQuantity = createQuantityEstimator(config)
  const differenceFor = (item: Loudspeaker, option: LoudspeakerConnectionOption) => Number((estimateSpl(item, option) - targetSplDb).toFixed(1))
  const useCase = useCases.find((item) => item.id === config.useCaseId) ?? useCases[0]
  const targetName = config.customTargetDb === null ? useCase.name : `${targetSplDb} dB`

  const allModels = getProducts(config.category)
  const suitedModels = allModels.filter((item) => item.status === 'current' && suitsTarget(item, targetSplDb, estimateSpl))
  const isSearching = search.trim() !== ''
  // A search covers every model. The current, recommended and favorite models always stay in the list.
  const models = isSearching
    ? searchProducts(allModels, search)
    : allModels.filter((item) => showAll || suitedModels.includes(item) || favorites.includes(item.id)
      || item.id === config.productId || item.id === recommendation.productId)
  const favoriteModels = models.filter((item) => favorites.includes(item.id))
  const groups = [
    ...(favoriteModels.length > 0 ? [{ label: 'Favorites', models: favoriteModels }] : []),
    ...groupModels(models.filter((item) => !favorites.includes(item.id))),
  ]
  // Keyed by number family, because a label's range shifts as the list is filtered.
  const groupKey = (group: ModelGroup) => group.label === 'Favorites' ? group.label : modelFamily(group.models[0])
  const isOpen = (group: ModelGroup) => isSearching || models.length <= SHORT_LIST || (openGroups[groupKey(group)]
    ?? (group.label === 'Favorites' || group.models.some((item) => item.id === config.productId || item.id === recommendation.productId)))

  const selectConnection = (item: Loudspeaker, option: LoudspeakerConnectionOption) => {
    // Keeps the groups on screen as they are, rather than closing the previous model's group mid-click.
    setOpenGroups(Object.fromEntries([...Object.entries(openGroups), ...groups.filter(isOpen).map((group) => [groupKey(group), true])]))
    update({ productId: item.id, connectionOption: option.label, manualModelOverride: true, manualConnectionOverride: true })
  }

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
            <span>
              {item.model}
              {item.status !== 'current' && <span className="muted model-note">{statusNames[item.status]}</span>}
              {item.toConfirm.length > 0 && <span className="muted model-note">Data to be confirmed</span>}
            </span>
          </div>
        </th>
        <td className="model-quantity">{estimateQuantity(item)}</td>
        <td>
          <div className="taps">
            {item.options.map((option) => {
              const difference = differenceFor(item, option)
              const isSuggested = item.id === recommendation.productId && option.label === recommendation.connectionOption
              return (
                <button key={option.label} type="button"
                  className={difference >= 0 ? 'tap meets' : 'tap'}
                  aria-pressed={item.id === config.productId && option.label === config.connectionOption}
                  aria-label={`${item.model}, ${option.label}, ${formatDifference(difference)} against target${isSuggested ? ', recommended' : ''}`}
                  onClick={() => selectConnection(item, option)}>
                  <strong>{option.kind === 'direct' ? `${option.impedanceOhms} Ω` : `${option.watts} W`}</strong>
                  <span>{formatDifference(difference)}</span>
                  {option.label.includes('70V') && <em>{option.label.includes('25V') ? '70/25V only' : '70V only'}</em>}
                  {isSuggested && <em>Recommended</em>}
                </button>
              )
            })}
          </div>
        </td>
      </tr>
    )
  }

  const renderGroup = (group: ModelGroup) => {
    const open = isOpen(group)
    const reaching = group.models.filter((item) => item.options.some((option) => differenceFor(item, option) >= 0)).length
    const canToggle = !isSearching && models.length > SHORT_LIST
    const summary = (
      <>
        <strong>{group.label}</strong>
        <span className="muted">{group.models.length} {group.models.length === 1 ? 'model' : 'models'}{(showAll || isSearching) && `, ${reaching} can reach the target`}</span>
      </>
    )
    return (
      <tbody key={groupKey(group)}>
        <tr className="group-row">
          <th scope="rowgroup" colSpan={3}>
            {canToggle ? (
              <button type="button" aria-expanded={open} onClick={() => setOpenGroups({ ...openGroups, [groupKey(group)]: !open })}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
                {summary}
              </button>
            ) : <div>{summary}</div>}
          </th>
        </tr>
        {open && group.models.map(renderRow)}
      </tbody>
    )
  }

  return (
    <main className="expert-screen">
      <div className="spec-bar">
        <RoomFields {...props} />
        <HeightField {...props} />
        <ListenerField {...props} />
        <label className="field target-field">
          <span className="field-label">Application</span>
          <select value={config.useCaseId} onChange={(event) => updateRequirements({ useCaseId: event.target.value, customTargetDb: null, customDensity: null })}>
            {useCases.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <div className="field">
          <span className="field-label">Mounting</span>
          <Segmented label="Mounting" value={config.category}
            onChange={(category) => { if (category !== config.category) { setSearch(''); updateRequirements({ category }) } }}
            options={[{ value: 'ceiling', label: 'Ceiling' }, { value: 'pendant', label: 'Pendant' }]} />
        </div>
        <div className="field">
          <span className="field-label">Target SPL</span>
          <div className="dimension-inputs">
            <NumberInput label="Target SPL in dB" value={String(targetSplDb)} step="any" min={MIN_TARGET_DB} max={MAX_TARGET_DB}
              isValid={(entered) => entered >= MIN_TARGET_DB && entered <= MAX_TARGET_DB}
              onCommit={(entered) => updateRequirements({ customTargetDb: entered === useCase.targetSplDb ? null : Number(entered.toFixed(1)) })} />
            <span>dB</span>
            {config.customTargetDb !== null && (
              <button type="button" className="text-button" onClick={() => updateRequirements({ customTargetDb: null })}>Reset to {useCase.targetSplDb} dB</button>
            )}
          </div>
        </div>
      </div>
      <div className="expert-body">
        <section className="model-panel" aria-label="Models and taps">
          <div className="model-filters">
            <label className="field">
              <span className="field-label">Search models</span>
              <input type="search" placeholder="Type a model name" value={search} onChange={(event) => setSearch(event.target.value)} />
            </label>
            <Segmented label="Models to show" value={showAll ? 'all' : 'suited'} onChange={(value) => setShowAll(value === 'all')}
              options={[{ value: 'suited', label: `Suits ${targetName} (${suitedModels.length})` }, { value: 'all', label: `All (${allModels.length})` }]} />
          </div>
          <p className="muted">
            {isSearching
              ? `Searching all ${allModels.length} ${config.category} models: ${models.length} found.`
              : showAll
                ? 'Each button is a tap or direct connection, with its level against target. Orange meets it.'
                : `Current models with a tap or direct connection from 0 to ${SUITED_RANGE_DB} dB above target, plus your current, recommended and favorite models. Orange buttons meet the target.`}
          </p>
          <div className="model-table" tabIndex={0} role="region" aria-label="Model list">
            {models.length > 0
              ? <table><thead><tr><th scope="col">Model</th><th scope="col">Speakers</th><th scope="col">Tap / direct impedance</th></tr></thead>{groups.map(renderGroup)}</table>
              : <p className="empty">No {config.category} models match that search.</p>}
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
          {results.heightTooLow && <p className="note" role="alert">The speakers need to be at least 2 ft above the listeners. Check the heights.</p>}
          {(product.status !== 'current' || product.toConfirm.length > 0) && (
            <div className="note">
              {product.status !== 'current' && <p>{statusNames[product.status]}.</p>}
              {product.toConfirm.map((item) => <p key={item}>To confirm: {item}.</p>)}
            </div>
          )}
          <div className="plan-controls">
            <label className="field density-field">
              <span className="field-label">Density</span>
              <select value={getDensity(config)} onChange={(event) => {
                const density = event.target.value as Density
                updateRequirements({ customDensity: density === useCase.density ? null : density })
              }}>
                {Object.entries(densityNames).map(([density, name]) => <option key={density} value={density}>{name}{density === useCase.density ? ' (suggested)' : ''}</option>)}
              </select>
            </label>
            <Segmented label="Arrangement" value={config.arrangement} onChange={(arrangement) => updateRequirements({ arrangement })}
              options={[{ value: 'square', label: 'Square' }, { value: 'hexagonal', label: 'Hexagonal' }]} />
            <label className="check-row">
              <input type="checkbox" checked={config.showCoverage} onChange={(event) => update({ showCoverage: event.target.checked })} />
              Show coverage
            </label>
            <label className="check-row">
              <input type="checkbox" checked={config.peopleAlongWalls} onChange={(event) => update({ peopleAlongWalls: event.target.checked })} />
              People sit along the walls
            </label>
          </div>
          <RoomPlan config={config} results={results} showSpeakers showCoverage={config.showCoverage} showMeasurements />
          <dl className="details">
            <dt>Quantity</dt><dd>{results.quantity}</dd>
            {results.quantity === 1 ? (
              <>
                <dt>Spacing</dt><dd>Centered in the room</dd>
                <dt>Speaker from the walls</dt><dd>{formatRounded(results.positions[0].x, config.units)} × {formatRounded(results.positions[0].y, config.units)}</dd>
              </>
            ) : rowDetails.map(([label, value]) => <Fragment key={label}><dt>{label}</dt><dd>{value}</dd></Fragment>)}
            <dt>At the walls</dt><dd>{describeWalls(results.wallDropDb)}</dd>
            <dt>Level variation</dt><dd>{results.levelVariationDb.toFixed(1)} dB</dd>
            <dt>Total transformer load</dt>
            <dd>{results.transformerLoadWatts === null
              ? 'Not applicable (direct input)'
              : `${results.quantity} × ${selectedOption.watts} W = ${results.transformerLoadWatts} W`}</dd>
            <dt>Amplifier (load plus 20%)</dt><dd>{results.amplifierWatts === null ? 'To be confirmed' : `${results.amplifierWatts} W`}</dd>
          </dl>
          <p className="muted small">Uses JBL’s DSD formulas and corrected speaker data. Not yet validated by JBL engineering. Levels at the walls are estimates.</p>
        </section>
      </div>
    </main>
  )
}
