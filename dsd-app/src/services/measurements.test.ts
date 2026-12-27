import { describe, expect, it } from 'vitest'
import type { LayoutRequest } from './layout'
import { buildLayout, planLayout } from './layout'
import { placeMeasurements } from './measurements'

const place = (patch: Partial<LayoutRequest>) => {
  const request: LayoutRequest = { lengthMeters: 12, widthMeters: 18, dropMeters: 1.5, arrangement: 'hexagonal', density: 'minimum', peopleAlongWalls: false, ...patch }
  const scale = Math.min(500 / request.widthMeters, 400 / request.lengthMeters)
  return placeMeasurements(buildLayout(planLayout({ coverageAngleDeg: 90 }, request)), scale, 'imperial').measurements
}

describe('plan measurements', () => {
  it.each([['hexagonal', 6], ['square', 4]] as const)('measures %s rows at right angles, once each', (arrangement, count) => {
    for (const patch of [{}, { lengthMeters: 18, widthMeters: 12 }]) {
      const measurements = place({ arrangement, ...patch })
      expect(measurements).toHaveLength(count)
      expect(measurements.every(({ x1, y1, x2, y2 }) => x1 === x2 || y1 === y2)).toBe(true)
    }
  })

  it('leaves out labels that do not fit', () => {
    expect(place({ lengthMeters: 80, widthMeters: 80 }).some(({ label }) => label === null)).toBe(true)
  })
})
