import type { LoudspeakerConnectionOption, UnitSystem } from '../types'

export const METERS_PER_FOOT = 0.3048

export function metersToFeetInches(meters: number): { feet: number; inches: number } {
  const totalInches = Number((meters / METERS_PER_FOOT * 12).toFixed(2))
  const feet = Math.floor(totalInches / 12)
  return { feet, inches: Number((totalInches - feet * 12).toFixed(2)) }
}

export function feetInchesToMeters(feet: number, inches: number): number {
  if (!Number.isFinite(inches) || inches < 0 || inches >= 12) return NaN
  return ((Math.max(0, feet) * 12) + inches) * (METERS_PER_FOOT / 12)
}

export function formatMetersAsImperial(meters: number): string {
  const { feet, inches } = metersToFeetInches(meters)
  if (inches === 0) return `${feet} ft`
  return `${feet} ft ${String(inches).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')} in`
}

export function formatDistance(meters: number, units: UnitSystem): string {
  return units === 'imperial' ? formatMetersAsImperial(meters) : `${meters.toFixed(2)} m`
}

/** Nearest inch or centimeter, for calculated positions. */
export function formatRounded(meters: number, units: UnitSystem): string {
  return formatDistance(units === 'imperial' ? Math.round(meters / METERS_PER_FOOT * 12) / 12 * METERS_PER_FOOT : meters, units)
}

export function describeWalls(wallDropDb: number | null, mode: 'guided' | 'expert' = 'guided'): string {
  if (mode === 'expert') {
    if (wallDropDb === null) return 'N/A (exceeds layout estimate limit)'
    if (wallDropDb < 0.05) return '0.0 dB (even with center)'
    return `−${wallDropDb.toFixed(1)} dB vs. center`
  }
  if (wallDropDb === null) return 'Not estimated for a room this large'
  if (Math.round(wallDropDb) < 1) return 'About the same volume as the middle'
  if (wallDropDb < 2.5) return 'Nearly the same volume as the middle'
  if (wallDropDb < 4.5) return 'A little quieter than the middle'
  return 'Noticeably quieter than the middle'
}

export function formatConnectionDisplay(option: LoudspeakerConnectionOption, mode: 'guided' | 'expert'): string {
  if (mode === 'expert' && option.kind === 'direct') {
    return `${option.impedanceOhms} Ω Low-Z (direct)`
  }
  return option.label
}

export function formatDifference(decibels: number): string {
  return `${decibels < 0 ? '−' : '+'}${Math.abs(decibels).toFixed(1)} dB`
}
