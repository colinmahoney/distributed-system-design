import type { UnitSystem } from '../types'
import { feetInchesToMeters, metersToFeetInches } from '../utils/units'
import { NumberInput } from './NumberInput'

const MAX_METERS = 150

function MetersInput({ toMeters, onChange, ...input }: {
  label: string
  value: string
  step: string
  min?: number
  max?: number
  toMeters: (entered: number) => number
  onChange: (meters: number) => void
}) {
  const isValid = (entered: number) => {
    const meters = toMeters(entered)
    return meters > 0 && meters <= MAX_METERS
  }
  return <NumberInput {...input} isValid={isValid} onCommit={(entered) => onChange(toMeters(entered))} />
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
          <MetersInput label={`${label} feet`} value={String(feet)} step="1" min={0} max={492}
            toMeters={(entered) => entered < 0 ? NaN : feetInchesToMeters(entered, inches)} onChange={onChange} />
          <span>ft</span>
          <MetersInput label={`${label} inches`} value={String(inches)} step="1" min={0} max={11}
            toMeters={(entered) => !Number.isInteger(entered) || entered < 0 || entered > 11 ? NaN : feetInchesToMeters(feet, entered)} onChange={onChange} />
          <span>in</span>
        </div>
      ) : (
        <div className="dimension-inputs">
          <MetersInput label={`${label} meters`} value={value.toFixed(2)} step="any"
            toMeters={(entered) => entered} onChange={onChange} />
          <span>m</span>
        </div>
      )}
    </div>
  )
}
