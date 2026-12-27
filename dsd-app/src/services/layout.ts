import type { Arrangement, Density, LayoutResult, Loudspeaker, LoudspeakerPosition } from '../types'

/*
 * Layout rules from JBL's Distributed System Design (DSD) 3.9.
 * By default this places speakers as DSD does: at the density's exact spacing, with any leftover distance at the walls.
 * One difference: staggered rows follow the longer wall. DSD always runs them along the length, so swapping length and width changed the design.
 */

interface DensityRule {
  /** Spacing as a multiple of the coverage radius. */
  spacing: number
  /** Level added by neighboring speakers. */
  addedDb: number
  variationDb: number
}

export const densityNames: Record<Density, string> = {
  maximum: 'Maximum overlap',
  minimum: 'Minimum overlap',
  edge: 'Edge to edge',
  'edge-1.4': '1.4 × edge to edge',
  'edge-2': '2 × edge to edge',
}

const densityRules: Record<Arrangement, Record<Density, DensityRule>> = {
  square: {
    maximum: { spacing: 1, addedDb: 5.17, variationDb: 1.4 },
    minimum: { spacing: Math.SQRT2, addedDb: 2.02, variationDb: 2 },
    edge: { spacing: 2, addedDb: 0.66, variationDb: 4.35 },
    'edge-1.4': { spacing: 2.8, addedDb: 0.35, variationDb: 6.83 },
    'edge-2': { spacing: 4, addedDb: 0.19, variationDb: 10.44 },
  },
  hexagonal: {
    maximum: { spacing: 1, addedDb: 5.38, variationDb: 1.2 },
    minimum: { spacing: Math.sqrt(3), addedDb: 1.36, variationDb: 2.6 },
    edge: { spacing: 2, addedDb: 0.95, variationDb: 5.4 },
    'edge-1.4': { spacing: 2.8, addedDb: 0.5, variationDb: 10.2 },
    'edge-2': { spacing: 4, addedDb: 0.28, variationDb: 17.3 },
  },
}

export interface LayoutRequest {
  lengthMeters: number
  widthMeters: number
  /** Height of the speakers above the listeners. */
  dropMeters: number
  arrangement: Arrangement
  density: Density
  peopleAlongWalls: boolean
}

interface Line {
  count: number
  /** Distance from the wall to the first speaker. */
  offset: number
  step: number
}

/**
 * Fits speakers along one room dimension. DSD adds a line only when more than 0.6 of a space is left over.
 * With people along the walls, the same speakers spread out, but only where that brings them nearer the walls.
 */
function fitLine(size: number, step: number, peopleAlongWalls: boolean): Line {
  const spaces = size / step
  if (spaces <= 1.6) return { count: 1, offset: size / 2, step }
  const whole = Math.floor(spaces)
  const remainder = spaces - whole
  const line = remainder <= 0.6
    ? { count: whole, offset: (1 + remainder) / 2 * step, step }
    : { count: whole + 1, offset: remainder / 2 * step, step }
  const evenOffset = size / (2 * line.count)
  return peopleAlongWalls && line.count > 1 && line.offset > evenOffset
    ? { count: line.count, offset: evenOffset, step: evenOffset * 2 }
    : line
}

export interface LayoutPlan {
  quantity: number
  addedDb: number
  coverageRadiusMeters: number
  levelVariationDb: number
  /** The side that staggered rows run along. Null for a square grid. */
  rowsAlong: 'length' | 'width' | null
  across: Line
  along: Line
}

/** Works out the layout without listing every position, so it is cheap to run for every model. */
export function planLayout(speaker: Pick<Loudspeaker, 'coverageAngleDeg'>, request: LayoutRequest): LayoutPlan {
  const { lengthMeters, widthMeters, dropMeters, arrangement, peopleAlongWalls } = request
  const rule = densityRules[arrangement][request.density]
  const coverageRadiusMeters = dropMeters * Math.tan(speaker.coverageAngleDeg * Math.PI / 360)
  const spacing = rule.spacing * coverageRadiusMeters
  // DSD lays out very small hexagonal designs as a square grid.
  const staggered = arrangement === 'hexagonal' && 2 / Math.sqrt(3) * lengthMeters * widthMeters / spacing ** 2 > 4.5
  const rowsAlong = !staggered ? null : widthMeters > lengthMeters ? 'width' : 'length'
  // Neighboring rows are offset by half a space, so places along a row are half a space apart and every other one is filled.
  const stepFor = (side: 'length' | 'width') =>
    rowsAlong === null ? spacing : rowsAlong === side ? spacing / 2 : spacing * Math.sqrt(3) / 2
  const across = fitLine(widthMeters, stepFor('width'), peopleAlongWalls)
  const along = fitLine(lengthMeters, stepFor('length'), peopleAlongWalls)
  const places = across.count * along.count
  return {
    // A staggered layout fills every other place, starting in the corner.
    quantity: staggered ? Math.ceil(places / 2) : places,
    addedDb: places === 1 ? 0 : rule.addedDb,
    coverageRadiusMeters,
    levelVariationDb: rule.variationDb,
    rowsAlong,
    across,
    along,
  }
}

export function buildLayout(plan: LayoutPlan): LayoutResult {
  const { across, along, rowsAlong } = plan
  const staggered = rowsAlong !== null
  const positions: LoudspeakerPosition[] = []
  for (let row = 0; row < along.count; row++) {
    for (let column = 0; column < across.count; column++) {
      if (staggered && row % 2 !== column % 2) continue
      positions.push({ x: across.offset + column * across.step, y: along.offset + row * along.step, row, column })
    }
  }
  const lineSpacing = (line: Line) => line.count === 1 ? null : line.step * (staggered ? 2 : 1)
  return {
    quantity: positions.length,
    positions,
    rowsAlong,
    spacingX: lineSpacing(across),
    spacingY: lineSpacing(along),
    coverageRadiusMeters: plan.coverageRadiusMeters,
    levelVariationDb: plan.levelVariationDb,
  }
}

export interface RowMeasurements {
  /** From the wall to row 1, or from row 1 to row 2. */
  toRow: number
  wallToFirstSpeaker: number
  /** Null when the row has a single speaker. */
  betweenSpeakers: number | null
}

/**
 * What an installer needs to set out staggered rows, all at right angles to the walls.
 * The first two rows repeat across the room. Returns null when there are no staggered rows to describe.
 */
export function measureStaggeredRows({ positions, rowsAlong }: Pick<LayoutResult, 'positions' | 'rowsAlong'>): [RowMeasurements, RowMeasurements] | null {
  if (rowsAlong === null) return null
  const places = positions.map(({ x, y, row, column }) => rowsAlong === 'width'
    ? { line: row, along: x, across: y }
    : { line: column, along: y, across: x })
  const first = places.filter((place) => place.line === 0)
  const second = places.filter((place) => place.line === 1)
  if (first.length === 0 || second.length === 0) return null
  const measure = (row: typeof places, from: number): RowMeasurements => ({
    toRow: row[0].across - from,
    wallToFirstSpeaker: row[0].along,
    betweenSpeakers: row.length > 1 ? row[1].along - row[0].along : null,
  })
  return [measure(first, 0), measure(second, first[0].across)]
}

/** Average continuous level for music and speech, as DSD reports it. */
export function averageLevel(sensitivityDb: number, watts: number, dropMeters: number, addedDb: number): number {
  return sensitivityDb + 10 * Math.log10(watts) - 20 * Math.log10(dropMeters) + addedDb - 4
}

const WALL_ZONE_METERS = 0.9144
const WALL_REFLECTION = 0.5
const MAX_SPEAKERS_FOR_ESTIMATE = 1500

/**
 * Estimates how much quieter the outer 3 ft is than the middle of the room, in dB.
 * This is not part of DSD. It is a simplified model with partial wall reflections, meant for comparing layouts.
 */
export function estimateWallDrop(coverageAngleDeg: number, request: LayoutRequest, positions: LoudspeakerPosition[]): number | null {
  if (positions.length > MAX_SPEAKERS_FOR_ESTIMATE) return null
  const { lengthMeters: length, widthMeters: width, dropMeters } = request
  const exponent = Math.log(0.25) / Math.log(Math.cos(coverageAngleDeg * Math.PI / 360)) / 2
  const dropSquared = dropMeters ** 2
  const energy = (dx: number, dy: number) => (dropSquared / (dropSquared + dx * dx + dy * dy)) ** exponent
  const samples = positions.length > 200 ? 12 : 24
  const walls = { total: 0, count: 0 }
  const middle = { total: 0, count: 0 }

  for (let i = 0; i < samples; i++) {
    for (let j = 0; j < samples; j++) {
      const x = (i + 0.5) * width / samples
      const y = (j + 0.5) * length / samples
      const nearWall = Math.min(x, width - x, y, length - y) < WALL_ZONE_METERS
      const nearMiddle = Math.abs(x - width / 2) < width * 0.3 && Math.abs(y - length / 2) < length * 0.3
      if (!nearWall && !nearMiddle) continue
      let level = 0
      for (const speaker of positions) {
        level += energy(x - speaker.x, y - speaker.y) + WALL_REFLECTION * (
          energy(x + speaker.x, y - speaker.y) + energy(x - 2 * width + speaker.x, y - speaker.y)
          + energy(x - speaker.x, y + speaker.y) + energy(x - speaker.x, y - 2 * length + speaker.y))
      }
      if (nearWall) { walls.total += level; walls.count++ }
      if (nearMiddle) { middle.total += level; middle.count++ }
    }
  }
  if (walls.count === 0 || middle.count === 0) return 0
  return 10 * Math.log10(middle.total / middle.count / (walls.total / walls.count))
}
