import { useId } from 'react'
import type { CalculationResults, DesignConfiguration, LoudspeakerPosition } from '../types'
import { formatDistance, formatRounded } from '../utils/units'

function closestSpeakerPair(firstRow: LoudspeakerPosition[], secondRow: LoudspeakerPosition[]) {
  let closest: { from: LoudspeakerPosition; to: LoudspeakerPosition; distance: number } | undefined
  for (const from of firstRow) {
    for (const to of secondRow) {
      const distance = Math.hypot(to.x - from.x, to.y - from.y)
      if (!closest || distance < closest.distance) closest = { from, to, distance }
    }
  }
  return closest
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
  const firstRow = results.positions.filter((position) => position.row === 0)
  const speakerRows = Array.from(new Set(results.positions.map((position) => position.row)))
    .sort((a, b) => a - b)
    .map((row) => results.positions.filter((position) => position.row === row))
  const horizontalSegments = firstRow.length > 0
    ? [
        { start: 0, end: firstRow[0].x, distance: firstRow[0].x, kind: 'W', anchor: firstRow[0] },
        ...firstRow.slice(1).map((position, index) => ({
          start: firstRow[index].x,
          end: position.x,
          distance: position.x - firstRow[index].x,
          kind: 'S',
        })),
        {
          start: firstRow[firstRow.length - 1].x,
          end: config.room.widthMeters,
          distance: config.room.widthMeters - firstRow[firstRow.length - 1].x,
          kind: 'W',
          anchor: firstRow[firstRow.length - 1],
        },
      ]
    : []
  const verticalSegments = speakerRows.length > 0
    ? [
        { start: 0, end: speakerRows[0][0].y, distance: speakerRows[0][0].y, kind: 'W', anchor: speakerRows[0][0] },
        ...speakerRows.slice(1).map((row, index) => closestSpeakerPair(speakerRows[index], row))
          .filter((pair): pair is NonNullable<typeof pair> => pair !== undefined)
          .map((pair) => ({ ...pair, kind: 'S' })),
        {
          start: speakerRows[speakerRows.length - 1][0].y,
          end: config.room.lengthMeters,
          distance: config.room.lengthMeters - speakerRows[speakerRows.length - 1][0].y,
          kind: 'W',
          anchor: speakerRows[speakerRows.length - 1][0],
        },
      ]
    : []

  // In a crowded plan the labels would overlap, so only those that fit are drawn.
  const labelFor = (meters: number) => {
    const text = formatRounded(meters, config.units)
    return text.length * 7 <= meters * scale ? text : null
  }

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
      {showSpeakers && showMeasurements && <g className="layout-measurements" aria-label="Wall offsets and speaker spacing">
        {horizontalSegments.map((segment, index) => {
          const isSpacing = segment.kind === 'S'
          const y = 'anchor' in segment
            ? roomY + segment.anchor.y * scale
            : roomY + firstRow[0].y * scale - 16
          const x1 = roomX + segment.start * scale
          const x2 = roomX + segment.end * scale
          return (
            <g key={`horizontal-${index}`}>
              {isSpacing && (
                <>
                  <line x1={x1} y1={roomY + firstRow[0].y * scale} x2={x1} y2={y} />
                  <line x1={x2} y1={roomY + firstRow[0].y * scale} x2={x2} y2={y} />
                </>
              )}
              <line x1={x1} y1={y} x2={x2} y2={y} />
              <line x1={x1} y1={y - 4} x2={x1} y2={y + 4} />
              <line x1={x2} y1={y - 4} x2={x2} y2={y + 4} />
              <text x={(x1 + x2) / 2} y={y - 5} textAnchor="middle" paintOrder="stroke">
                {labelFor(segment.distance)}
              </text>
            </g>
          )
        })}
        {verticalSegments.map((segment, index) => {
          if ('from' in segment) {
            const x1 = roomX + segment.from.x * scale
            const y1 = roomY + segment.from.y * scale
            const x2 = roomX + segment.to.x * scale
            const y2 = roomY + segment.to.y * scale
            const dx = x2 - x1
            const dy = y2 - y1
            const length = Math.hypot(dx, dy)
            const offsetX = -dy / length * 18
            const offsetY = dx / length * 18
            const mx = (x1 + x2) / 2 + offsetX
            const my = (y1 + y2) / 2 + offsetY
            let angle = Math.atan2(dy, dx) * 180 / Math.PI
            if (angle > 90) angle -= 180
            return (
              <g key={`vertical-${index}`}>
                <line x1={x1} y1={y1} x2={x1 + offsetX} y2={y1 + offsetY} />
                <line x1={x2} y1={y2} x2={x2 + offsetX} y2={y2 + offsetY} />
                <line x1={x1 + offsetX} y1={y1 + offsetY} x2={x2 + offsetX} y2={y2 + offsetY} />
                <text x={mx} y={my} textAnchor="middle" transform={`rotate(${angle} ${mx} ${my})`} paintOrder="stroke">
                  {labelFor(segment.distance)}
                </text>
              </g>
            )
          }
          const y1 = roomY + segment.start * scale
          const y2 = roomY + segment.end * scale
          const midY = (y1 + y2) / 2
          const x = roomX + segment.anchor.x * scale
          return (
            <g key={`vertical-${index}`}>
              <line x1={x} y1={y1} x2={x} y2={y2} />
              <line x1={x - 4} y1={y1} x2={x + 4} y2={y1} />
              <line x1={x - 4} y1={y2} x2={x + 4} y2={y2} />
              <text x={x + 8} y={midY} textAnchor="middle" transform={`rotate(-90 ${x + 8} ${midY})`} paintOrder="stroke">
                {labelFor(segment.distance)}
              </text>
            </g>
          )
        })}
      </g>}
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
