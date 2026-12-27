import { describe, expect, it } from 'vitest'
import { buildLayout, measureStaggeredRows, planLayout, type LayoutRequest } from './layout'

const request: LayoutRequest = {
  lengthMeters: 12, widthMeters: 18, dropMeters: 1.5, arrangement: 'hexagonal', density: 'minimum', peopleAlongWalls: false,
}
const layoutFor = (patch: Partial<LayoutRequest> = {}) =>
  buildLayout(planLayout({ coverageAngleDeg: 90 }, { ...request, ...patch }))

describe('staggered row measurements', () => {
  it.each([['width', {}], ['length', { lengthMeters: 18, widthMeters: 12 }]] as const)('locates every speaker in the first two rows along the %s', (side, patch) => {
    const layout = layoutFor(patch)
    expect(layout.rowsAlong).toBe(side)
    const rows = measureStaggeredRows(layout)!
    const rowAcross = [rows[0].toRow, rows[0].toRow + rows[1].toRow]
    for (const row of [0, 1]) {
      const speakers = layout.positions
        .filter((position) => (side === 'width' ? position.row : position.column) === row)
        .map(({ x, y }) => side === 'width' ? { along: x, across: y } : { along: y, across: x })
      expect(speakers.length).toBeGreaterThan(1)
      speakers.forEach((speaker, index) => {
        expect(speaker.across).toBeCloseTo(rowAcross[row])
        expect(speaker.along).toBeCloseTo(rows[row].wallToFirstSpeaker + index * rows[row].betweenSpeakers!)
      })
    }
  })

  it('leaves out speaker spacing for a row with one speaker', () => {
    const rows = measureStaggeredRows({
      rowsAlong: 'width',
      positions: [{ x: 1, y: 1, row: 0, column: 0 }, { x: 5, y: 1, row: 0, column: 2 }, { x: 3, y: 2, row: 1, column: 1 }],
    })!
    expect(rows[0].betweenSpeakers).toBe(4)
    expect(rows[1]).toEqual({ toRow: 1, wallToFirstSpeaker: 3, betweenSpeakers: null })
  })

  it('does not apply when rows line up', () => {
    expect(measureStaggeredRows(layoutFor({ arrangement: 'square' }))).toBeNull()
    expect(measureStaggeredRows(layoutFor({ lengthMeters: 4, widthMeters: 4 }))).toBeNull()
  })
})

describe('room orientation', () => {
  it.each(['square', 'hexagonal'] as const)('turns the same %s design with the room', (arrangement) => {
    const byPlace = (a: number[], b: number[]) => a[0] - b[0] || a[1] - b[1]
    const rounded = (values: number[]) => values.map((value) => Number(value.toFixed(6)))
    for (let long = 8; long <= 40; long += 3.1) {
      for (let short = 3; short < long; short += 2.3) {
        for (const peopleAlongWalls of [false, true]) {
          const longer = layoutFor({ arrangement, peopleAlongWalls, lengthMeters: long, widthMeters: short })
          const wider = layoutFor({ arrangement, peopleAlongWalls, lengthMeters: short, widthMeters: long })
          expect(wider.positions.map(({ x, y }) => rounded([y, x])).sort(byPlace))
            .toEqual(longer.positions.map(({ x, y }) => rounded([x, y])).sort(byPlace))
        }
      }
    }
  })
})
