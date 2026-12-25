import { describe, expect, it } from 'vitest'
import { feetInchesToMeters, formatMetersAsImperial, metersToFeetInches } from './units'

describe('unit conversion', () => {
  it('converts feet and inches to meters and back', () => {
    const meters = feetInchesToMeters(24, 6)
    expect(meters).toBeCloseTo(7.4676, 4)
    expect(metersToFeetInches(meters)).toEqual({ feet: 24, inches: 6 })
  })

  it('rejects inches outside 0 through 12', () => {
    expect(Number.isNaN(feetInchesToMeters(10, 12))).toBe(true)
    expect(Number.isNaN(feetInchesToMeters(10, -1))).toBe(true)
  })

  it('omits zero inches and avoids trailing decimal precision in labels', () => {
    expect(formatMetersAsImperial(feetInchesToMeters(41, 0))).toBe('41 ft')
    expect(formatMetersAsImperial(feetInchesToMeters(40, 0))).toBe('40 ft')
    expect(formatMetersAsImperial(feetInchesToMeters(24, 6))).toBe('24 ft 6 in')
  })

  it('carries rounded inches into the next foot', () => {
    const meters = feetInchesToMeters(8, 0)
    expect(metersToFeetInches(meters)).toEqual({ feet: 8, inches: 0 })
    expect(formatMetersAsImperial(meters)).toBe('8 ft')
  })
})
