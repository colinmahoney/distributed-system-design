import { RoomFields } from '../components/RoomFields'
import { RoomPlan } from '../components/RoomPlan'
import type { ScreenProps } from '../components/screenProps'
import { useCases } from '../data/useCases'
import { applyRecommendation, createSplEstimator, getConnectionOption, getProduct } from '../services/calculations'
import type { LoudspeakerCategory } from '../types'
import { formatDistance } from '../utils/units'

const steps = ['Room size', 'What you’ll hear', 'Ceiling', 'Your system']
const ceilings: { category: LoudspeakerCategory; name: string; detail: string }[] = [
  { category: 'ceiling', name: 'Flat ceiling with space above it', detail: 'Tiles or plasterboard. Speakers fit flush.' },
  { category: 'pendant', name: 'Open or very high ceiling', detail: 'Exposed beams or concrete. Speakers hang down.' },
]

// The loudness bars run from 60 to 100 dB, which spans every target.
const barPosition = (spl: number) => `${Math.max(4, Math.min(100, (spl - 60) / 40 * 100))}%`

function describeLevel(difference: number, isLowestSufficient: boolean) {
  if (difference < 0) return `${Math.abs(difference).toFixed(1)} dB too quiet`
  return isLowestSufficient || difference < 6 ? 'Loud enough' : 'Louder than needed'
}

function SystemStep({ config, results, update }: Omit<ScreenProps, 'updateRequirements'>) {
  const product = getProduct(config.productId)
  const option = getConnectionOption(product, config.connectionOption)
  const useCase = useCases.find((item) => item.id === config.useCaseId) ?? useCases[0]
  const estimateSpl = createSplEstimator(config)
  const taps = product.options.filter((item) => item.kind === 'transformer')
  const target = results.targetSplDb
  const lowestSufficientTap = taps.find((tap) => estimateSpl(tap) >= target)
  const dimensions = `${formatDistance(config.room.lengthMeters, config.units)} × ${formatDistance(config.room.widthMeters, config.units)}`

  return (
    <>
      <h1>{results.quantity} × {product.model}</h1>
      {config.manualModelOverride ? (
        <div className="note">
          <p>You chose this speaker yourself, so it stays when you change your answers.</p>
          <button type="button" className="secondary-button" onClick={() => update(applyRecommendation(config))}>Use the suggested speaker</button>
        </div>
      ) : results.recommendation.meetsTarget ? (
        <p>We suggest this {config.category} speaker because it can reach the {target} dB you need for {useCase.name.toLowerCase()} in a {dimensions} room.</p>
      ) : (
        <p className="note">No {config.category} speaker in the list reaches the {target} dB you need in this room. This is the closest. Ask an audio designer, or choose a quieter use.</p>
      )}
      <h2>How much power should each speaker get?</h2>
      {taps.length > 0 ? (
        <>
          <p className="muted">This setting is called the tap. Each doubling adds about 3 dB, a small but noticeable step up, and uses twice the amplifier power.</p>
          <div className="option-list">
            {taps.map((tap) => {
              const spl = estimateSpl(tap)
              return (
                <button key={tap.label} type="button" className="option tap-option" aria-pressed={tap.label === config.connectionOption}
                  onClick={() => update({ connectionOption: tap.label, manualConnectionOverride: true })}>
                  <strong>{tap.watts} W</strong>
                  <span className="level-bar" aria-hidden="true">
                    <span className="level-fill" style={{ width: barPosition(spl) }} />
                    <span className="level-target" style={{ left: barPosition(target) }} />
                  </span>
                  <span>{describeLevel(Number((spl - target).toFixed(1)), tap === lowestSufficientTap)}</span>
                </button>
              )
            })}
          </div>
          <p className="muted small">The black line marks the {target} dB your room needs.</p>
        </>
      ) : <p className="muted">This speaker connects directly to the amplifier, so there is no tap to choose.</p>}
      {taps.length > 0 && option.kind === 'direct' && <p className="note">This design uses the {option.label} connection, so no tap is in use.</p>}
      <p>
        <strong>For your installer:</strong> {results.quantity} × {product.model}, {option.label}
        {results.transformerLoadWatts !== null && `, ${results.transformerLoadWatts} W total`}, spaced{' '}
        {formatDistance(results.spacingX, config.units)} × {formatDistance(results.spacingY, config.units)}.
      </p>
    </>
  )
}

export function GuidedScreen({ step, onStepChange, ...props }: ScreenProps & { step: number; onStepChange: (step: number) => void }) {
  const { config, results, updateRequirements } = props
  const lastStep = steps.length - 1
  return (
    <main className="guided-screen">
      <nav className="steps" aria-label="Steps">
        {steps.map((label, index) => (
          <button key={label} type="button" aria-current={index === step ? 'step' : undefined} onClick={() => onStepChange(index)}>
            {index + 1}. {label}
          </button>
        ))}
      </nav>
      <div className="guided-body">
        <section className="guided-question">
          {step === 0 && (
            <>
              <h1>How big is the room?</h1>
              <p className="muted">Rough measurements are fine. Size sets how many speakers you need, and height sets how far each one’s sound spreads.</p>
              <div className="guided-fields"><RoomFields {...props} /></div>
            </>
          )}
          {step === 1 && (
            <>
              <h1>What will people hear?</h1>
              <p className="muted">This sets how loud the system needs to be.</p>
              <div className="option-list">
                {useCases.map((item) => (
                  <button key={item.id} type="button" className="option" aria-pressed={item.id === config.useCaseId}
                    onClick={() => updateRequirements({ useCaseId: item.id })}>
                    <span><strong>{item.plainName}</strong><span className="muted">{item.examples}</span></span>
                    <span className="muted">{item.targetSplDb} dB</span>
                  </button>
                ))}
              </div>
            </>
          )}
          {step === 2 && (
            <>
              <h1>What does the ceiling look like?</h1>
              <p className="muted">This decides whether speakers sit in the ceiling or hang below it.</p>
              <div className="option-list">
                {ceilings.map((item) => (
                  <button key={item.category} type="button" className="option" aria-pressed={item.category === config.category}
                    onClick={() => { if (item.category !== config.category) updateRequirements({ category: item.category }) }}>
                    <span><strong>{item.name}</strong><span className="muted">{item.detail}</span></span>
                  </button>
                ))}
              </div>
              {config.category === 'pendant' && (
                <p className="note">Hanging speakers use their own height: {formatDistance(config.room.pendantHeightMeters, config.units)} above the floor.{' '}
                  <button type="button" className="text-button" onClick={() => onStepChange(0)}>Change speaker height</button></p>
              )}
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
          <RoomPlan config={config} results={results} showCoverage showMeasurements={false} />
          <p><strong>{results.quantity} speakers</strong> are estimated to cover this room. Each circle shows the area one speaker covers.</p>
          <p className="muted small">Demonstration results only. Acoustic calculations and loudspeaker specifications have not been validated.</p>
        </section>
      </div>
    </main>
  )
}
