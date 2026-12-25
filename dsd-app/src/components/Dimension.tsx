import { useState } from 'react'
import type { UnitSystem } from '../types'
import { feetInchesToMeters, metersToFeetInches } from '../utils/units'

const MAX_METERS = 150

function NumberInput({ label, value, step, toMeters, onCommit }: {
  label: string
  value: string
  step: string
  toMeters: (entered: number) => number
  onCommit: (meters: number) => void
}) {
  // Holds what is being typed, so a half-finished or empty entry never reaches the calculations.
  const [draft, setDraft] = useState<string | null>(null)
  const isValid = (text: string) => {
    const meters = toMeters(Number(text))
    return text !== '' && meters > 0 && meters <= MAX_METERS
  }
  return (
    <input
      aria-label={label}
      aria-invalid={draft !== null && !isValid(draft)}
      type="number"
      min="0"
      step={step}
      value={draft ?? value}
      onChange={(event) => {
        const text = event.target.value
        setDraft(text)
        if (isValid(text)) onCommit(toMeters(Number(text)))
      }}
      onBlur={() => setDraft(null)}
    />
  )
}

export function Dimension({ units, label, value, onChange }: {
  units: UnitSystem
  label: string
  value: number
  onChange: (meters: number) => void
}) {
  const { feet, inches } = metersToFeetInches(value)
  return (
    <div className="field dimension" role="group" aria-label={label}>
      <span className="field-label">{label}</span>
      {units === 'imperial' ? (
        <div className="dimension-inputs">
          <NumberInput label={`${label} feet`} value={String(feet)} step="1"
            toMeters={(entered) => entered < 0 ? NaN : feetInchesToMeters(entered, inches)} onCommit={onChange} />
          <span>ft</span>
          <NumberInput label={`${label} inches`} value={String(inches)} step="any"
            toMeters={(entered) => feetInchesToMeters(feet, entered)} onCommit={onChange} />
          <span>in</span>
        </div>
      ) : (
        <div className="dimension-inputs">
          <NumberInput label={`${label} meters`} value={value.toFixed(2)} step="any"
            toMeters={(entered) => entered} onCommit={onChange} />
          <span>m</span>
        </div>
      )}
    </div>
  )
}
