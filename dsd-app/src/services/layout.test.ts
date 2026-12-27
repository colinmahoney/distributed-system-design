import { describe, expect, it } from 'vitest'
import { buildLayout, measureStaggeredRows, planLayout, type LayoutRequest } from './layout'

const request: LayoutRequest = {
  lengthMeters: 12, widthMeters: 18, dropMeters: 1.5, arrangement: 'hexagonal', density: 'minimum', peopleAlongWalls: false,
}
const positionsFor = (patch: Partial<LayoutRequest> = {}) =>
  buildLayout(planLayout({ coverageAngleDeg: 90 }, { ...request, ...patch })).positions

describe('staggered row measurements', () => {
  it('locates every speaker in the first two rows', () => {
    const positions = positionsFor()
    const rows = measureStaggeredRows(positions)!
    const rowY = [rows[0].toRow, rows[0].toRow + rows[1].toRow]
    for (const row of [0, 1]) {
      const speakers = positions.filter((position) => position.row === row)
      expect(speakers.length).toBeGreaterThan(1)
      speakers.forEach((speaker, index) => {
        expect(speaker.y).toBeCloseTo(rowY[row])
        expect(speaker.x).toBeCloseTo(rows[row].wallToFirstSpeaker + index * rows[row].betweenSpeakers!)
      })
    }
  })

  it('leaves out speaker spacing for a row with one speaker', () => {
    const rows = measureStaggeredRows([{ x: 1, y: 1, row: 0, column: 0 }, { x: 5, y: 1, row: 0, column: 2 }, { x: 3, y: 2, row: 1, column: 1 }])!
    expect(rows[0].betweenSpeakers).toBe(4)
    expect(rows[1]).toEqual({ toRow: 1, wallToFirstSpeaker: 3, betweenSpeakers: null })
  })

  it('does not apply when rows line up', () => {
    expect(measureStaggeredRows(positionsFor({ arrangement: 'square' }))).toBeNull()
    expect(measureStaggeredRows(positionsFor({ lengthMeters: 4, widthMeters: 4 }))).toBeNull()
  })
})
