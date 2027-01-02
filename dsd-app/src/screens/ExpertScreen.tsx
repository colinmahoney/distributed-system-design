import { Fragment, useState } from 'react'
import { NoFit } from '../components/NoFit'
import { NumberInput } from '../components/NumberInput'
import { HeightField, ListenerField, RoomFields } from '../components/RoomFields'
import { RoomPlan } from '../components/RoomPlan'
import type { ScreenProps } from '../components/screenProps'
import { Segmented } from '../components/Segmented'
import { useCases } from '../data/useCases'
import { applyRecommendation, createQuantityEstimator, createSplEstimator, getBassLimitHz, getConnectionOption, getDensity, getProduct, getProducts, getSuitedProducts, isCustomPreset, searchProducts } from '../services/calculations'
import { densityNames } from '../services/layout'
import { describeRows } from '../services/measurements'
import { describeAmplifier, directAmplifierNote } from '../services/power'
import { groupModels, modelFamily, type ModelGroup } from '../services/modelGroups'
import type { Density, Loudspeaker, LoudspeakerConnectionOption } from '../types'
import { readStored, writeStored } from '../utils/storage'
import { describeWalls, formatConnectionDisplay, formatDifference } from '../utils/units'

const MIN_TARGET_DB = 50
const MAX_TARGET_DB = 115
// Short lists open every group, so there is nothing left to click.
const SHORT_LIST = 12
const FAVORITES_KEY = 'dsd-favorite-models'
const statusNames = { limited: 'Limited availability', discontinued: 'Discontinued' }
const LF_LIMIT_OPTIONS: { value: string; label: string }[] = [
  { value: '', label: 'No limit' },
  { value: '100', label: '≤ 100 Hz' },
  { value: '80', label: '≤ 80 Hz' },
  { value: '70', label: '≤ 70 Hz' },
  { value: '60', label: '≤ 60 Hz' },
  { value: '50', label: '≤ 50 Hz' },
]

function readFavorites(): string[] {
  const stored = readStored<unknown>(FAVORITES_KEY, [])
  return Array.isArray(stored) ? stored.filter((item) => typeof item === 'string') : []
}

export function ExpertScreen(props: ScreenProps) {
  const { config, results, update, updateRequirements } = props
  const [search, setSearch] = useState('')
  const [showAll, setShowAll] = useState(false)
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({})
  const [favorites, setFavorites] = useState(readFavorites)

  const { recommendation, targetSplDb, hasSpeaker } = results
  const currentId = hasSpeaker ? config.productId : null
  const product = getProduct(config.productId)
  const selectedOption = getConnectionOption(product, config.connectionOption)
  const amplifier = describeAmplifier(results, selectedOption, 'expert')
  const isModelOverride = config.productId !== recommendation?.productId
  const isRecommended = !isModelOverride && config.connectionOption === recommendation?.connectionOption

  const estimateSpl = createSplEstimator(config)
  const estimateQuantity = createQuantityEstimator(config)
  const differenceFor = (item: Loudspeaker, option: LoudspeakerConnectionOption) => Number((estimateSpl(item, option) - targetSplDb).toFixed(1))
  const useCase = useCases.find((item) => item.id === config.useCaseId) ?? useCases[0]
  const customActive = isCustomPreset(config)
  const bassLimitHz = getBassLimitHz(config)
  const allowAllCommercial = Boolean(config.customPreset) || useCase.id === 'paging'
  const filterParts = [
    'Current non-VA',
    ...(!allowAllCommercial ? ['Control series'] : []),
    ...(bassLimitHz !== null ? [`LF ≤ ${bassLimitHz} Hz`] : []),
    `≥ ${targetSplDb} dB SPL`,
  ]

  const allModels = getProducts(config.category)
  const suitedModels = getSuitedProducts(config)
  const isSearching = search.trim() !== ''
  // A search covers every model. The current, recommended and favorite models always stay in the list.
  const models = isSearching
    ? searchProducts(allModels, search)
    : allModels.filter((item) => showAll || suitedModels.includes(item) || favorites.includes(item.id)
      || item.id === currentId || item.id === recommendation?.productId)
  const favoriteModels = models.filter((item) => favorites.includes(item.id))
  const groups = [
    ...(favoriteModels.length > 0 ? [{ label: 'Favorites', models: favoriteModels }] : []),
    ...groupModels(models.filter((item) => !favorites.includes(item.id))),
  ]
  // Keyed by product family so open/closed state stays stable as the list is filtered.
  const groupKey = (group: ModelGroup) => group.label === 'Favorites' ? group.label : modelFamily(group.models[0])
  const isOpen = (group: ModelGroup) => isSearching || models.length <= SHORT_LIST || (openGroups[groupKey(group)]
    ?? (group.label === 'Favorites' || group.models.some((item) => item.id === currentId || item.id === recommendation?.productId)))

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

  const renderTapButton = (item: Loudspeaker, option: LoudspeakerConnectionOption) => {
    const difference = differenceFor(item, option)
    const isSuggested = item.id === recommendation?.productId && option.label === recommendation.connectionOption
    const classes = ['tap', option.kind === 'direct' ? 'tap-direct' : '', difference >= 0 ? 'meets' : ''].filter(Boolean).join(' ')
    const displayOption = formatConnectionDisplay(option, 'expert')
    return (
      <button key={option.label} type="button"
        className={classes}
        aria-pressed={item.id === currentId && option.label === config.connectionOption}
        aria-label={`${item.model}, ${displayOption}, ${formatDifference(difference)} headroom vs. target${isSuggested ? ', recommended' : ''}`}
        onClick={() => selectConnection(item, option)}>
        <strong>{option.kind === 'direct' ? `${option.impedanceOhms} Ω` : `${option.watts} W`}</strong>
        <span>{formatDifference(difference)}</span>
        {option.kind === 'direct' && <span className="tap-sub">Low-Z</span>}
        {option.label.includes('70V') && <em>{option.label.includes('25V') ? '70/25V only' : '70V only'}</em>}
        {isSuggested && <em>Recommended</em>}
      </button>
    )
  }

  const renderRow = (item: Loudspeaker) => {
    const isFavorite = favorites.includes(item.id)
    const transformerOptions = item.options.filter((option) => option.kind === 'transformer')
    const directOptions = item.options.filter((option) => option.kind === 'direct')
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
            {transformerOptions.length > 0 && (
              <div className="taps-group">
                {transformerOptions.map((option) => renderTapButton(item, option))}
              </div>
            )}
            {transformerOptions.length > 0 && directOptions.length > 0 && (
              <span className="taps-divider" aria-hidden="true" />
            )}
            {directOptions.length > 0 && (
              <div className="taps-group">
                {directOptions.map((option) => renderTapButton(item, option))}
              </div>
            )}
          </div>
        </td>
      </tr>
    )
  }

  const renderGroup = (group: ModelGroup) => {
    const open = isOpen(group)
    const reaching = group.models.filter((item) => item.options.some((option) => differenceFor(item, option) >= 0)).length
    const canToggle = !isSearching && (models.length > SHORT_LIST || groups.length > 1)
    const summary = (
      <>
        <strong>{group.label}</strong>
        <span className="muted">{group.models.length} {group.models.length === 1 ? 'model' : 'models'}{(showAll || isSearching) && `, ${reaching} meet target SPL`}</span>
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

  const recProduct = recommendation ? getProduct(recommendation.productId) : null
  const recOption = recProduct && recommendation ? getConnectionOption(recProduct, recommendation.connectionOption) : null

  return (
    <main className="expert-screen">
      <div className="spec-bar">
        <div className="spec-row">
          <RoomFields {...props} />
          <HeightField {...props} mode="expert" />
          <ListenerField {...props} />
          <div className="field">
            <span className="field-label">Mounting</span>
            <Segmented label="Mounting" value={config.category}
              onChange={(category) => { if (category !== config.category) { setSearch(''); updateRequirements({ category }) } }}
              options={[{ value: 'ceiling', label: 'Ceiling' }, { value: 'pendant', label: 'Pendant' }]} />
          </div>
        </div>
        <div className="spec-row">
          <div className="preset-group">
            <label className="field preset-field">
              <span className="field-label">Application preset</span>
              <select value={customActive ? 'custom' : config.useCaseId} onChange={(event) => {
                const value = event.target.value
                if (value === 'custom') {
                  updateRequirements({
                    customPreset: true,
                    customTargetDb: targetSplDb,
                    customDensity: getDensity(config),
                    customBassLimitHz: bassLimitHz,
                  })
                } else {
                  updateRequirements({
                    useCaseId: value,
                    customPreset: false,
                    customTargetDb: null,
                    customDensity: null,
                    customBassLimitHz: undefined,
                  })
                }
              }}>
                {useCases.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                <option value="custom">Custom</option>
              </select>
            </label>
            <div className="field">
              <span className="field-label">Target SPL</span>
              <div className="dimension-inputs">
                <NumberInput label="Target SPL in dB SPL" value={String(targetSplDb)} step="any" min={MIN_TARGET_DB} max={MAX_TARGET_DB}
                  disabled={!customActive}
                  isValid={(entered) => entered >= MIN_TARGET_DB && entered <= MAX_TARGET_DB}
                  onCommit={(entered) => updateRequirements({ customTargetDb: Number(entered.toFixed(1)) })} />
                <span>dB SPL</span>
              </div>
            </div>
            <label className="field density-field">
              <span className="field-label">Spacing density</span>
              <select disabled={!customActive} value={getDensity(config)} onChange={(event) => {
                updateRequirements({ customDensity: event.target.value as Density })
              }}>
                {Object.entries(densityNames).map(([density, name]) => <option key={density} value={density}>{name}</option>)}
              </select>
            </label>
            <label className="field lf-field">
              <span className="field-label">LF limit (−10 dB)</span>
              <select disabled={!customActive} value={bassLimitHz === null ? '' : String(bassLimitHz)} onChange={(event) => {
                const value = event.target.value
                updateRequirements({ customBassLimitHz: value === '' ? null : Number(value) })
              }}>
                {LF_LIMIT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </label>
          </div>
          <div className="layout-group">
            <div className="field">
              <span className="field-label">Grid</span>
              <Segmented label="Grid pattern" value={config.arrangement} onChange={(arrangement) => updateRequirements({ arrangement })}
                options={[{ value: 'square', label: 'Square' }, { value: 'hexagonal', label: 'Hexagonal' }]} />
            </div>
            <div className="field">
              <span className="field-label">Coverage priority</span>
              <Segmented label="Coverage priority" value={config.peopleAlongWalls ? 'walls' : 'center'}
                onChange={(priority) => update({ peopleAlongWalls: priority === 'walls' })}
                options={[
                  { value: 'center', label: 'Center of room', title: 'Holds target spacing density across the interior; outer walls may roll off.' },
                  { value: 'walls', label: 'Wall-to-wall', title: 'Spreads the same speaker count closer to the walls where that reduces perimeter roll-off.' },
                ]} />
            </div>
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
              options={[{ value: 'suited', label: `${customActive ? 'Matches criteria' : 'Matches preset'} (${suitedModels.length})` }, { value: 'all', label: `All (${allModels.length})` }]} />
          </div>
          <p className="muted">
            {isSearching
              ? `Searching all ${allModels.length} ${config.category} models: ${models.length} found.`
              : showAll
                ? `Showing all ${allModels.length} ${config.category} models (including legacy and VA). Highlighted taps meet ${targetSplDb} dB SPL.`
                : `Active filter: ${filterParts.join(' · ')} (plus active, recommended, and starred models). Highlighted taps meet target SPL.`}
          </p>
          <div className="model-table" tabIndex={0} role="region" aria-label="Model list">
            {models.length > 0
              ? <table><thead><tr><th scope="col">Model</th><th scope="col">Qty</th><th scope="col">70V/100V tap / Low-Z</th></tr></thead>{groups.map(renderGroup)}</table>
              : <p className="empty">{isSearching ? `No ${config.category} models match that search.` : `No ${config.category} models match this filter. Choose All to see every model.`}</p>}
          </div>
        </section>
        <section className="design-panel" aria-label="Current design">
          {!hasSpeaker && <h1>No speaker to recommend</h1>}
          {recommendation === null && <NoFit results={results} category={config.category} useCase={useCase} mode="expert" isCustom={customActive} />}
          {hasSpeaker && <><div className="selection">
            <div>
              <h1>{product.model} {isModelOverride && <span className="tag">Override</span>}</h1>
              <p>{formatConnectionDisplay(selectedOption, 'expert')} {!isRecommended && !isModelOverride && <span className="tag">Override</span>}</p>
              <p className="muted">
                {recProduct && recOption && (isRecommended
                  ? 'Recommended model and tap.'
                  : `Recommended: ${recProduct.model}, ${formatConnectionDisplay(recOption, 'expert')}`)}
              </p>
            </div>
            {(!isRecommended || config.manualModelOverride) && (
              <button type="button" className="secondary-button"
                onClick={() => update(applyRecommendation(config))}>{recommendation ? 'Restore recommendation' : 'Clear selection'}</button>
            )}
          </div>
          <dl className="metrics">
            <div><dt>Target SPL</dt><dd>{targetSplDb} dB SPL</dd></div>
            <div><dt>Predicted SPL</dt><dd>{results.estimatedSplDb} dB SPL</dd></div>
            <div className={results.meetsTarget ? 'meets' : 'misses'}>
              <dt>{results.meetsTarget ? 'Headroom' : 'Shortfall'}</dt><dd>{formatDifference(results.differenceDb)}</dd>
            </div>
          </dl>
          </>}
          {results.heightTooLow && <p className="note" role="alert">Mounting height must be at least 2 ft above ear height. Check ceiling/suspension and ear height.</p>}
          {hasSpeaker && (product.status !== 'current' || product.toConfirm.length > 0) && (
            <div className="note">
              {product.status !== 'current' && <p>{statusNames[product.status]}.</p>}
              {product.toConfirm.map((item) => <p key={item}>To confirm: {item}.</p>)}
            </div>
          )}
          <div className="plan-toolbar">
            <label className="check-row">
              <input type="checkbox" checked={config.showCoverage} onChange={(event) => update({ showCoverage: event.target.checked })} />
              Show −6 dB coverage
            </label>
          </div>
          <RoomPlan config={config} results={results} showSpeakers={hasSpeaker} showCoverage={config.showCoverage} showMeasurements />
          {hasSpeaker && <><dl className="details">
            <dt>Qty</dt><dd>{results.quantity}</dd>
            {describeRows(results, config, 'expert').map(([label, value]) => <Fragment key={label}><dt>{label}</dt><dd>{value}</dd></Fragment>)}
            <dt>Perimeter roll-off</dt><dd>{describeWalls(results.wallDropDb, 'expert')}</dd>
            <dt>SPL variance</dt><dd>{results.levelVariationDb.toFixed(1)} dB (±{(results.levelVariationDb / 2).toFixed(1)} dB)</dd>
            <dt>Total 70V/100V load</dt>
            <dd>{results.transformerLoadWatts === null
              ? 'N/A (Low-Z)'
              : `${results.quantity} × ${selectedOption.watts} W = ${results.transformerLoadWatts} W`}</dd>
            <dt>{amplifier.label}</dt><dd>{amplifier.value}</dd>
          </dl>
          {selectedOption.kind === 'direct' && <p>{directAmplifierNote(product, 'expert')}</p>}
          <p className="muted small">Calculated with JBL DSD 3.9 formulas and corrected transducer data. Pending JBL engineering validation. Perimeter roll-off is estimated.</p></>}
        </section>
      </div>
    </main>
  )
}
