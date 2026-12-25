import type { UnitSystem } from '../types'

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

export function formatDifference(decibels: number): string {
  return `${decibels < 0 ? '−' : '+'}${Math.abs(decibels).toFixed(1)} dB`
}
