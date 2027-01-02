import { useState } from 'react'

export function NumberInput({ label, value, step, min = 0, max, disabled = false, isValid, onCommit }: {
  label: string
  value: string
  step: string
  min?: number
  max?: number
  disabled?: boolean
  isValid: (entered: number) => boolean
  onCommit: (entered: number) => void
}) {
  // Holds what is being typed, so a half-finished or empty entry never reaches the calculations.
  const [draft, setDraft] = useState<string | null>(null)
  const accepts = (text: string) => text !== '' && isValid(Number(text))
  return (
    <input
      aria-label={label}
      aria-invalid={!disabled && draft !== null && !accepts(draft)}
      type="number"
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      value={disabled ? value : (draft ?? value)}
      onChange={(event) => {
        const text = event.target.value
        setDraft(text)
        if (accepts(text)) onCommit(Number(text))
      }}
      onBlur={() => setDraft(null)}
    />
  )
}
