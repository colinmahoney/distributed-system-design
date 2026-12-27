import { useId } from 'react'
import { measureRows, type RowMeasurements } from '../services/layout'
import type { CalculationResults, DesignConfiguration, UnitSystem } from '../types'
import { formatDistance, formatRounded } from '../utils/units'

interface Label {
  x: number
  y: number
  /** Reads bottom to top, beside a vertical line. */
  turned: boolean
}

interface Measurement {
  text: string
  x1: number
  y1: number
  x2: number
  y2: number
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
 * Places the row measurements. Rows on a square grid are all alike, so only the first is measured in full. Everything is worked out along and across the rows, then turned to match the room.
 * Each label takes the first spot where it fits and touches no other label. Labels without one are left to the list below the plan.
 */
function placeMeasurements(first: RowMeasurements, second: RowMeasurements | null, { rowsAlong, staggered }: CalculationResults, scale: number, units: UnitSystem): Measurement[] {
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
  return [
    ...(first.betweenSpeakers === null ? [] : [add(first.betweenSpeakers, { along: along1, across: across1 }, 'along', [-1], false)]),
    ...(second === null ? [] : [add(second.toRow, { along: along2, across: across1 }, 'across', [-1, 1], false)]),
    add(first.toRow, { along: along1, across: 0 }, 'across', [-1, 1], true),
    add(first.wallToFirstSpeaker, { along: 0, across: across1 }, 'along', [-1, 1], true),
    ...(second === null || !staggered ? [] : [add(second.wallToFirstSpeaker, { along: 0, across: across2 }, 'along', [1, -1], false)]),
    ...(second === null || !staggered || second.betweenSpeakers === null ? [] : [add(second.betweenSpeakers, { along: along2, across: across2 }, 'along', [1], false)]),
  ]
}

/** Carries a one-speaker first row on to the point where the distance to row 2 is measured. */
function rowExtension(first: RowMeasurements, second: RowMeasurements, rowsAlong: 'length' | 'width', scale: number) {
  const across = first.toRow * scale
  const from = first.wallToFirstSpeaker * scale
  const to = second.wallToFirstSpeaker * scale
  return rowsAlong === 'width' ? { x1: from, y1: across, x2: to, y2: across } : { x1: across, y1: from, x2: across, y2: to }
}

export function RoomPlan({ config, results, showSpeakers, showCoverage, showMeasurements }: {
  config: DesignConfiguration
  results: CalculationResults
  showSpeakers: boolean
  showCoverage: boolean
  showMeasurements: boolean
}) {
  const clipId = useId()
  const diagramWidth = 600
  const diagramHeight = 500
  const scale = Math.min(
    (diagramWidth - 100) / config.room.widthMeters,
    (diagramHeight - 100) / config.room.lengthMeters,
  )
  const roomWidth = config.room.widthMeters * scale
  const roomHeight = config.room.lengthMeters * scale
  const roomX = (diagramWidth - roomWidth) / 2
  const roomY = (diagramHeight - roomHeight) / 2
  const [firstRow, secondRow] = measureRows(results)

  return (
    <svg viewBox={`0 ${roomY - 50} ${diagramWidth} ${roomHeight + 60}`} role="img" aria-label={showSpeakers ? 'Top-down room loudspeaker layout' : 'Top-down room outline'}>
      <rect x={roomX} y={roomY} width={roomWidth} height={roomHeight} fill="#fff" />
      <clipPath id={clipId}><rect x={roomX} y={roomY} width={roomWidth} height={roomHeight} /></clipPath>
      <g clipPath={`url(#${clipId})`}>
      {showSpeakers && showCoverage && results.positions.map((position, index) => (
        <circle
          key={`coverage-${index}`}
          cx={roomX + position.x * scale}
          cy={roomY + position.y * scale}
          r={results.coverageRadiusMeters * scale}
          fill="#ff7618"
          fillOpacity="0.12"
          stroke="#ff7618"
          strokeOpacity="0.35"
          strokeWidth="1.5"
        />
      ))}
      </g>
      <rect x={roomX} y={roomY} width={roomWidth} height={roomHeight} fill="none" stroke="#242424" strokeWidth="3" />
      {showSpeakers && results.positions.map((position, index) => (
        <g key={index}>
          <circle cx={roomX + position.x * scale} cy={roomY + position.y * scale} r="8" fill="#ff7618" stroke="#fff" strokeWidth="2" />
          <circle cx={roomX + position.x * scale} cy={roomY + position.y * scale} r="2.5" fill="#242424" />
        </g>
      ))}
      {showSpeakers && showMeasurements && (
        <g className="layout-measurements" aria-label="Wall offsets, row distance and speaker spacing" transform={`translate(${roomX} ${roomY})`}>
          {results.staggered && secondRow && firstRow.betweenSpeakers === null && (
            <line {...rowExtension(firstRow, secondRow, results.rowsAlong, scale)} strokeDasharray="4 4" />
          )}
          {placeMeasurements(firstRow, secondRow, results, scale, config.units).map(({ text, x1, y1, x2, y2, label }, index) => {
            const tickX = y1 === y2 ? 0 : 4
            const tickY = y1 === y2 ? 4 : 0
            return (
              <g key={index}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} />
                <line x1={x1 - tickX} y1={y1 - tickY} x2={x1 + tickX} y2={y1 + tickY} />
                <line x1={x2 - tickX} y1={y2 - tickY} x2={x2 + tickX} y2={y2 + tickY} />
                {label && (
                  <text x={label.x} y={label.y} textAnchor="middle" dominantBaseline="central" paintOrder="stroke"
                    transform={label.turned ? `rotate(-90 ${label.x} ${label.y})` : undefined}>{text}</text>
                )}
              </g>
            )
          })}
        </g>
      )}
      <line x1={roomX} y1={roomY - 24} x2={roomX + roomWidth} y2={roomY - 24} stroke="#777" strokeWidth="1" />
      <line x1={roomX} y1={roomY - 31} x2={roomX} y2={roomY - 17} stroke="#777" />
      <line x1={roomX + roomWidth} y1={roomY - 31} x2={roomX + roomWidth} y2={roomY - 17} stroke="#777" />
      <text x={roomX + roomWidth / 2} y={roomY - 32} textAnchor="middle" className="dimension-label">
        {formatDistance(config.room.widthMeters, config.units)}
      </text>
      <line x1={roomX - 24} y1={roomY} x2={roomX - 24} y2={roomY + roomHeight} stroke="#777" strokeWidth="1" />
      <line x1={roomX - 31} y1={roomY} x2={roomX - 17} y2={roomY} stroke="#777" />
      <line x1={roomX - 31} y1={roomY + roomHeight} x2={roomX - 17} y2={roomY + roomHeight} stroke="#777" />
      <text x={roomX - 38} y={roomY + roomHeight / 2} textAnchor="middle" transform={`rotate(-90 ${roomX - 38} ${roomY + roomHeight / 2})`} className="dimension-label">
        {formatDistance(config.room.lengthMeters, config.units)}
      </text>
    </svg>
  )
}
