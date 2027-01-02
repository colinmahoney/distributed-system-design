import { Fragment, useState } from 'react'
import { HeightField, RoomFields } from '../components/RoomFields'
import { NoFit } from '../components/NoFit'
import { RoomPlan } from '../components/RoomPlan'
import type { ScreenProps } from '../components/screenProps'
import { useCases } from '../data/useCases'
import { applyRecommendation, createSplEstimator, getConnectionOption, getProduct, isCustomPreset } from '../services/calculations'
import { describeRows } from '../services/measurements'
import { directAmplifierNote } from '../services/power'
import type { LoudspeakerCategory, LoudspeakerConnectionOption, UseCase } from '../types'
import { describeWalls, formatDistance } from '../utils/units'

const steps = ['Room size', 'Ceiling', 'What you’ll hear', 'Seating', 'Your system']
const ceilings: { category: LoudspeakerCategory; name: string; detail: string }[] = [
  { category: 'ceiling', name: 'Flat ceiling with space above it', detail: 'Drop ceiling tiles or drywall. Speakers sit flat in the ceiling.' },
  { category: 'pendant', name: 'Open or very high ceiling', detail: 'Exposed beams or concrete. Speakers hang down.' },
]
const seating: { peopleAlongWalls: boolean; name: string; detail: string }[] = [
  { peopleAlongWalls: false, name: 'Mostly in the middle', detail: 'Conference rooms, lobbies, open offices. Sound is most even in the middle, and the edges can be a little quieter.' },
  { peopleAlongWalls: true, name: 'Along the walls too', detail: 'Retail spaces, restaurant booths, perimeter seating. Moves speakers closer to the walls where that helps.' },
]

// The loudness bars run from 60 to 115 dB, which spans every target and nearly every tap.
const barPosition = (spl: number) => `${Math.max(4, Math.min(100, (spl - 60) / 55 * 100))}%`

/** Says in everyday words what choosing a tap would mean for the room. */
function describeTap(
  spl: number,
  target: number,
  suggestedSpl: number | undefined,
  isLoudest: boolean,
  isTopExcessive: boolean,
  useCase: UseCase,
) {
  if (suggestedSpl === undefined && isLoudest) {
    return { name: 'The closest we can get', reason: `The loudest this speaker goes, but still short of what you need. ${useCase.tooQuiet}` }
  }
  const shortfall = target - spl
  if (shortfall >= 6) return { name: 'Much too quiet', reason: 'Not enough for this use, even with the system turned all the way up.' }
  if (shortfall >= 3) return { name: 'Too quiet', reason: useCase.tooQuiet }
  if (shortfall > 0) return { name: 'A little too quiet', reason: 'Choose this only if you’d be happy with it softer than you described.' }
  const extra = spl - (suggestedSpl ?? target)
  if (extra === 0) return { name: 'Right for this room', reason: 'Loud enough for what you described, without paying for amplifier power you won’t use.' }
  if (extra < 5) return { name: 'Some extra volume', reason: 'Choose this if the room gets crowded or noisy and you’ll need to turn it up.' }
  if (extra < 8) return { name: 'A lot of extra volume', reason: 'Choose this if you also hold events that are much louder than everyday use.' }
  if (extra >= 11 || isTopExcessive) {
    return { name: 'Maximum volume', reason: 'Uses the speaker’s highest power setting—only needed if the room’s purpose changes completely.' }
  }
  return { name: 'Much more than you need', reason: 'Hard to justify unless you plan to use the room very differently later.' }
}

function SystemStep({ config, results, update }: Omit<ScreenProps, 'updateRequirements'>) {
  const [expandedProductId, setExpandedProductId] = useState<string | null>(null)
  const product = getProduct(config.productId)
  const option = getConnectionOption(product, config.connectionOption)
  const useCase = useCases.find((item) => item.id === config.useCaseId) ?? useCases[0]
  const customActive = isCustomPreset(config)
  if (!results.hasSpeaker) {
    return (
      <>
        <h1>We don’t have a speaker to suggest</h1>
        <NoFit results={results} category={config.category} useCase={useCase} mode="guided" isCustom={customActive} />
      </>
    )
  }
  const estimate = createSplEstimator(config)
  const estimateSpl = (tap: LoudspeakerConnectionOption) => estimate(product, tap)
  const taps = product.options.filter((item) => item.kind === 'transformer')
  const target = results.targetSplDb
  const suggestedTap = taps.find((tap) => estimateSpl(tap) >= target)
  const suggestedSpl = suggestedTap ? estimateSpl(suggestedTap) : undefined
  const isExcessive = (tap: LoudspeakerConnectionOption) =>
    suggestedSpl !== undefined && estimateSpl(tap) - suggestedSpl >= 8
  const excessiveTaps = taps.filter(isExcessive)
  const selectedIsExcessive = excessiveTaps.some((tap) => tap.label === config.connectionOption)
  const showExcessive = expandedProductId === product.id || selectedIsExcessive
  const visibleTaps = showExcessive ? taps : taps.filter((tap) => !isExcessive(tap))
  const dimensions = `${formatDistance(config.room.lengthMeters, config.units)} × ${formatDistance(config.room.widthMeters, config.units)}`
  const categoryLabel = config.category === 'ceiling' ? 'in-ceiling' : 'hanging'

  return (
    <>
      <h1>{results.quantity} × {product.model}</h1>
      {results.recommendation === null && <NoFit results={results} category={config.category} useCase={useCase} mode="guided" isCustom={customActive} />}
      {config.manualModelOverride ? (
        <div className="note">
          <p>You chose this speaker yourself, so it stays when you change your answers.</p>
          <button type="button" className="secondary-button" onClick={() => update(applyRecommendation(config))}>{results.recommendation ? 'Use the suggested speaker' : 'Clear this speaker'}</button>
        </div>
      ) : results.recommendation && (
        <p>
          {!customActive
            ? `${results.recommendation.modelsMeetingTarget} current ${categoryLabel} ${results.recommendation.modelsMeetingTarget === 1 ? 'speaker is' : 'speakers are'} loud enough for ${useCase.plainName.toLowerCase()} in a ${dimensions} room. We suggest this one because it uses the fewest speakers and the least power.`
            : `${results.recommendation.modelsMeetingTarget} current ${categoryLabel} ${results.recommendation.modelsMeetingTarget === 1 ? 'speaker' : 'speakers'} can reach your custom settings in a ${dimensions} room. We suggest this one because it uses the fewest speakers and the least power.`}
        </p>
      )}
      <h2>How loud should it be able to go?</h2>
      {taps.length > 0 ? (
        <>
          <p>We’ve picked a setting for you, so you can leave this as it is. It works like choosing a light bulb: a higher wattage can go louder, but it needs a bigger amplifier. You can always turn the system down, but never above the limit you choose here.</p>
          <div className="option-list">
            {visibleTaps.map((tap) => {
              const spl = estimateSpl(tap)
              const isTopExcessive = excessiveTaps.length > 1 && tap === excessiveTaps.at(-1)
              const { name, reason } = describeTap(spl, target, suggestedSpl, tap === taps.at(-1), isTopExcessive, useCase)
              return (
                <button key={tap.label} type="button" className="option tap-option" aria-pressed={tap.label === config.connectionOption}
                  onClick={() => update({ connectionOption: tap.label, manualConnectionOverride: true })}>
                  <span className="tap-heading">
                    <strong>{name}</strong>
                    {tap === suggestedTap && <span className="tag">Suggested</span>}
                  </span>
                  <span className="tap-watts">{tap.watts} W per speaker</span>
                  <span className="tap-reason">{reason}</span>
                  <span className="level-bar" aria-hidden="true">
                    <span className="level-fill" style={{ width: barPosition(spl) }} />
                    <span className="level-target" style={{ left: barPosition(target) }} />
                  </span>
                </button>
              )
            })}
          </div>
          {excessiveTaps.length > 0 && !selectedIsExcessive && (
            <button type="button" className="text-button tap-toggle"
              onClick={() => setExpandedProductId(expandedProductId === product.id ? null : product.id)}>
              {expandedProductId === product.id
                ? 'Hide higher power options'
                : `Show ${excessiveTaps.length} higher power ${excessiveTaps.length === 1 ? 'option' : 'options'}`}
            </button>
          )}
          <p className="muted small">The orange bar shows how loud each setting can go. The black line is how loud this room needs to be.</p>
        </>
      ) : <p className="muted">This speaker connects directly to the amplifier, so there is no volume limit to choose.</p>}
      {taps.length > 0 && option.kind === 'direct' && <p className="note">This design uses the {option.label} connection, so none of these settings is in use.</p>}
      <p>
        <strong>Share with your installer:</strong> {results.quantity} × {product.model}, {option.kind === 'transformer' ? `set to the ${option.label}` : option.label}
        {results.transformerLoadWatts !== null
          ? `, ${results.transformerLoadWatts} W total. Allow a ${results.amplifierWatts} W amplifier.`
          : `. Allow ${results.amplifierWatts} W of amplifier power in total (${results.quantity} × ${option.calculationWatts} W plus 20%). ${directAmplifierNote(product, 'guided')}`}
      </p>
      <dl className="details">
        {describeRows(results, config, 'guided').map(([label, value]) => <Fragment key={label}><dt>{label}</dt><dd>{value}</dd></Fragment>)}
      </dl>
    </>
  )
}

export function GuidedScreen({ step, onStepChange, ...props }: ScreenProps & { step: number; onStepChange: (step: number) => void }) {
  const { config, results, update, updateRequirements } = props
  const useCase = useCases.find((item) => item.id === config.useCaseId) ?? useCases[0]
  const customActive = isCustomPreset(config)
  const lastStep = steps.length - 1
  return (
    <main className="guided-screen">
      <nav className="steps" aria-label="Steps">
        {steps.map((label, index) => (
          <Fragment key={label}>
            {index === lastStep && <span className="step-divider" aria-hidden="true" />}
            <button type="button"
              aria-current={index === step ? 'step' : undefined}
              onClick={() => onStepChange(index)}>
              {index === lastStep ? label : `${index + 1}. ${label}`}
            </button>
          </Fragment>
        ))}
      </nav>
      <div className="guided-body">
        <section className="guided-question">
          {step === 0 && (
            <>
              <h1>How big is the room?</h1>
              <p className="muted">Rough measurements are fine.</p>
              <div className="guided-fields"><RoomFields {...props} /></div>
            </>
          )}
          {step === 1 && (
            <>
              <h1>What does the ceiling look like?</h1>
              <p className="muted">This decides whether speakers sit in the ceiling or hang below it, and how many you need.</p>
              <div className="option-list">
                {ceilings.map((item) => (
                  <button key={item.category} type="button" className="option" aria-pressed={item.category === config.category}
                    onClick={() => { if (item.category !== config.category) updateRequirements({ category: item.category }) }}>
                    <span><strong>{item.name}</strong><span className="muted">{item.detail}</span></span>
                  </button>
                ))}
              </div>
              <HeightField {...props} />
              <p className="muted">
                {config.category === 'pendant'
                  ? 'Measure from the floor to where the speakers will hang, not to the ceiling. The higher they hang, the wider their sound spreads.'
                  : 'Measure from the floor. The higher the ceiling, the wider each speaker’s sound spreads.'}
              </p>
            </>
          )}
          {step === 2 && (
            <>
              <h1>What will people hear?</h1>
              <p className="muted">This sets how loud the system needs to be, how evenly it covers the room, and how much bass the speakers need.</p>
              {customActive && (
                <p className="note">This design uses custom settings from Expert. Choosing an option here replaces them.</p>
              )}
              <div className="option-list">
                {useCases.map((item) => (
                  <button key={item.id} type="button" className="option" aria-pressed={!customActive && item.id === config.useCaseId}
                    onClick={() => updateRequirements({ useCaseId: item.id, customPreset: false, customTargetDb: null, customDensity: null, customBassLimitHz: undefined })}>
                    <span><strong>{item.plainName}</strong><span className="muted">{item.examples}</span></span>
                    <span className="option-meta">
                      <span>{item.loudnessCue}</span>
                      <span className="muted small">{item.coverageCue}</span>
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
          {step === 3 && (
            <>
              <h1>Will people sit or gather along the walls?</h1>
              <p className="muted">This decides where the speakers go. You’ll need the same number either way.</p>
              <div className="option-list">
                {seating.map((item) => (
                  <button key={item.name} type="button" className="option" aria-pressed={item.peopleAlongWalls === config.peopleAlongWalls}
                    onClick={() => update({ peopleAlongWalls: item.peopleAlongWalls })}>
                    <span><strong>{item.name}</strong><span className="muted">{item.detail}</span></span>
                  </button>
                ))}
              </div>
            </>
          )}
          {step === lastStep && <SystemStep {...props} />}
          <div className="step-actions">
            {step > 0 && <button type="button" className="secondary-button" onClick={() => onStepChange(step - 1)}>Back</button>}
            {step < lastStep && <button type="button" className="primary-button" onClick={() => onStepChange(step + 1)}>Next</button>}
          </div>
        </section>
        <section className="guided-plan">
          <h2>Your room from above</h2>
          <RoomPlan config={config} results={results} showSpeakers={step > 0 && results.hasSpeaker} showCoverage showMeasurements={step === lastStep} />
          {step === 0
            ? <p>Next, tell us about the ceiling and we’ll place the speakers.</p>
            : !results.hasSpeaker
              // The last step already says this beside the plan.
              ? step < lastStep && <NoFit results={results} category={config.category} useCase={useCase} mode="guided" />
              : <p><strong>{results.quantity} {results.quantity === 1 ? 'speaker' : 'speakers'}</strong> for this room. Each circle shows the main area one speaker covers.</p>}
          {step > 0 && results.heightTooLow && <p className="note" role="alert">The speakers need to be at least 2 ft above the listeners. Check the height.</p>}
          {step >= 3 && results.hasSpeaker && <p><strong>Near the walls:</strong> {describeWalls(results.wallDropDb, 'guided')}.{config.peopleAlongWalls && !results.wallOptionHelps && ' The standard layout already works well along the walls.'}</p>}
          {step > 0 && results.hasSpeaker && <p className="muted small">Estimates based on JBL speaker design formulas (pending final JBL engineering review). Volume near the walls is an estimate.</p>}
        </section>
      </div>
    </main>
  )
}
