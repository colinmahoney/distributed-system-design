import { useId } from 'react'
import { placeMeasurements } from '../services/measurements'
import type { CalculationResults, DesignConfiguration } from '../types'
import { formatDistance } from '../utils/units'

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
  const { measurements, extension } = placeMeasurements(results, scale, config.units)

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
          {extension && <line {...extension} strokeDasharray="4 4" />}
          {measurements.map(({ text, x1, y1, x2, y2, label }, index) => {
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
