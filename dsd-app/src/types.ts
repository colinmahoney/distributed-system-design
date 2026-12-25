export type UnitSystem = 'imperial' | 'metric'
export type LoudspeakerCategory = 'ceiling' | 'pendant'
export type Arrangement = 'square' | 'hexagonal'

export interface Project {
  name: string
  date: string
}

export interface Room {
  lengthMeters: number
  widthMeters: number
  ceilingHeightMeters: number
  pendantHeightMeters: number
}

export interface Loudspeaker {
  id: string
  model: string
  category: LoudspeakerCategory
  options: LoudspeakerConnectionOption[]
  source: string
}

export interface LoudspeakerConnectionOption {
  label: string
  kind: 'transformer' | 'direct'
  watts: number | null
  impedanceOhms: number | null
}

export interface UseCase {
  id: string
  name: string
  /** Plain-language wording for the guided route. */
  plainName: string
  examples: string
  /** What goes wrong if the system cannot reach the target. */
  tooQuiet: string
  targetSplDb: number
  demonstrated: true
}

export interface DesignConfiguration {
  project: Project
  units: UnitSystem
  room: Room
  category: LoudspeakerCategory
  useCaseId: string
  /** Replaces the use case's target when an expert sets their own. */
  customTargetDb: number | null
  productId: string
  connectionOption: string
  arrangement: Arrangement
  showCoverage: boolean
  manualModelOverride: boolean
  manualConnectionOverride: boolean
}

export interface LoudspeakerPosition {
  x: number
  y: number
  row: number
  column: number
}

export interface Recommendation {
  productId: string
  connectionOption: string
  meetsTarget: boolean
}

export interface LayoutResult {
  quantity: number
  positions: LoudspeakerPosition[]
  spacingX: number
  spacingY: number
  coverageRadiusMeters: number
}

export interface CalculationResults extends LayoutResult {
  recommendation: Recommendation
  estimatedSplDb: number
  targetSplDb: number
  differenceDb: number
  transformerLoadWatts: number | null
  meetsTarget: boolean
}
