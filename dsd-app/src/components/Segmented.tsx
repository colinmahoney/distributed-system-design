export function Segmented<T extends string>({ label, options, value, onChange, onDark = false }: {
  label: string
  options: { value: T; label: string; title?: string }[]
  value: T
  onChange: (value: T) => void
  onDark?: boolean
}) {
  return (
    <div className={onDark ? 'segmented on-dark' : 'segmented'} role="group" aria-label={label}>
      {options.map((option) => (
        <button key={option.value} type="button" title={option.title} aria-pressed={option.value === value} onClick={() => onChange(option.value)}>
          {option.label}
        </button>
      ))}
    </div>
  )
}
