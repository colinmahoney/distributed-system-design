import type { CalculationResults, DesignConfiguration, LayoutResult, UnitSystem } from '../types'
import { formatDistance, formatRounded } from '../utils/units'
import { measureRows } from './layout'

/** The same measurements as the plan, as a list, since the labels do not all fit in large rooms. */
export function describeRows(
  results: CalculationResults,
  { room, units }: DesignConfiguration,
  mode: 'guided' | 'expert' = 'guided',
): [string, string][] {
  if (results.quantity === 1) {
    const { x, y } = results.positions[0]
    return mode === 'expert'
      ? [['Placement', 'Centered'], ['Wall offsets', `${formatRounded(x, units)} × ${formatRounded(y, units)}`]]
      : [['Spacing', 'Centered in the room'], ['Speaker from the walls', `${formatRounded(x, units)} × ${formatRounded(y, units)}`]]
  }
  const [first, second] = measureRows(results)
  const side = results.rowsAlong === 'width' ? `Width (${formatDistance(room.widthMeters, units)})` : `Length (${formatDistance(room.lengthMeters, units)})`
  const rows: [string, number | null][] = mode === 'expert'
    ? results.staggered && second ? [
      ['Wall-to-row 1 offset', first.toRow],
      ['Row 1 wall offset', first.wallToFirstSpeaker],
      ['Row 1 on-center spacing', first.betweenSpeakers],
      ['Row 1–2 spacing', second.toRow],
      ['Row 2 wall offset', second.wallToFirstSpeaker],
      ['Row 2 on-center spacing', second.betweenSpeakers],
    ] : [
      ['Wall-to-row offset', first.toRow],
      ['Wall-to-first-speaker', first.wallToFirstSpeaker],
      ['On-center spacing', first.betweenSpeakers],
      ['Row spacing', second && second.toRow],
    ]
    : results.staggered && second ? [
      ['Wall to row 1', first.toRow],
      ['Row 1: wall to first speaker', first.wallToFirstSpeaker],
      ['Row 1: speaker to speaker', first.betweenSpeakers],
      ['Row 1 to row 2', second.toRow],
      ['Row 2: wall to first speaker', second.wallToFirstSpeaker],
      ['Row 2: speaker to speaker', second.betweenSpeakers],
    ] : [
      ['Wall to row 1', first.toRow],
      ['Wall to first speaker', first.wallToFirstSpeaker],
      ['Speaker to speaker', first.betweenSpeakers],
      ['Row to row', second && second.toRow],
    ]
  const axisLabel = mode === 'expert' ? 'Row axis' : 'Rows run along'
  return [[axisLabel, side], ...rows.flatMap(([label, meters]): [string, string][] => meters === null ? [] : [[label, formatRounded(meters, units)]])]
}

interface Label {
  x: number
  y: number
  /** Reads bottom to top, beside a vertical line. */
  turned: boolean
}

interface Line {
  x1: number
  y1: number
  x2: number
  y2: number
}

export interface Measurement extends Line {
  text: string
  label: Label | null
}

const LABEL_HEIGHT = 13
const labelLength = (text: string) => text.length * 5.3

function overlaps(a: Label & { text: string }, b: Label & { text: string }) {
  const size = ({ text, turned }: Label & { text: string }) =>
    turned ? { width: LABEL_HEIGHT, height: labelLength(text) } : { width: labelLength(text), height: LABEL_HEIGHT }
  return Math.abs(a.x - b.x) < (size(a).width + size(b).width) / 2 + 2
    && Math.abs(a.y - b.y) < (size(a).height + size(b).height) / 2 + 1
}

/**
 * Places the row measurements on a plan drawn at the given scale, for labels about 13 units tall.
 * Rows on a square grid are all alike, so only the first is measured in full. Everything is worked out along and across the rows, then turned to match the room.
 * Each label takes the first spot where it fits and touches no other label. Labels without one are left to the list below the plan.
 */
export function placeMeasurements(results: LayoutResult, scale: number, units: UnitSystem): { measurements: Measurement[]; extension: Line | null } {
  const { rowsAlong, staggered } = results
  const [first, second] = measureRows(results)
  const horizontalRows = rowsAlong === 'width'
  const point = (along: number, across: number) => horizontalRows ? { x: along, y: across } : { x: across, y: along }
  const placed: (Label & { text: string })[] = []

  const add = (meters: number, start: { along: number; across: number }, direction: 'along' | 'across', sides: number[], outside: boolean): Measurement => {
    const text = formatRounded(meters, units)
    const length = meters * scale
    const end = { ...start, [direction]: start[direction] + length }
    const from = point(start.along, start.across)
    const to = point(end.along, end.across)
    const turned = (direction === 'along') !== horizontalRows
    const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }
    const spots: Label[] = length < labelLength(text) ? [] : sides
      .map((side) => ({ x: middle.x + (turned ? side * 14 : 0), y: middle.y + (turned ? 0 : side * 14), turned }))
      .filter(({ x, y }) => x > LABEL_HEIGHT / 2 && y > LABEL_HEIGHT / 2)
    // A short distance from the wall is labeled just outside the room, where its line meets the wall.
    if (outside) spots.push(turned ? { x: from.x, y: -10, turned: false } : { x: -10, y: from.y, turned: true })
    const label = spots.find((spot) => !placed.some((other) => overlaps({ ...spot, text }, other))) ?? null
    if (label) placed.push({ ...label, text })
    return { text, x1: from.x, y1: from.y, x2: to.x, y2: to.y, label }
  }

  const across1 = first.toRow * scale
  const along1 = first.wallToFirstSpeaker * scale
  const along2 = second === null ? 0 : second.wallToFirstSpeaker * scale
  const across2 = second === null ? 0 : across1 + second.toRow * scale
  // Carries a one-speaker first row on to the point where the distance to row 2 is measured.
  const from = point(along1, across1)
  const to = point(along2, across1)
  const extension = staggered && second && first.betweenSpeakers === null ? { x1: from.x, y1: from.y, x2: to.x, y2: to.y } : null
  const measurements = [
    ...(first.betweenSpeakers === null ? [] : [add(first.betweenSpeakers, { along: along1, across: across1 }, 'along', [-1], false)]),
    ...(second === null ? [] : [add(second.toRow, { along: along2, across: across1 }, 'across', [-1, 1], false)]),
    add(first.toRow, { along: along1, across: 0 }, 'across', [-1, 1], true),
    add(first.wallToFirstSpeaker, { along: 0, across: across1 }, 'along', [-1, 1], true),
    ...(second === null || !staggered ? [] : [add(second.wallToFirstSpeaker, { along: 0, across: across2 }, 'along', [1, -1], false)]),
    ...(second === null || !staggered || second.betweenSpeakers === null ? [] : [add(second.betweenSpeakers, { along: along2, across: across2 }, 'along', [1], false)]),
  ]
  return { measurements, extension }
}
