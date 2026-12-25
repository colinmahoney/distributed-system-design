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
  targetSplDb: number
  demonstrated: true
}

export interface DesignConfiguration {
  project: Project
  units: UnitSystem
  room: Room
  category: LoudspeakerCategory
  useCaseId: string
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
  quantity: number
  arrangement: Arrangement
  reasoning: string
}

export interface LayoutResult {
  quantity: number
  positions: LoudspeakerPosition[]
  spacingX: number
  spacingY: number
  coverageRadiusMeters: number
}

export interface CalculationResults {
  recommendation: Recommendation
  quantity: number
  positions: LoudspeakerPosition[]
  spacingX: number
  spacingY: number
  coverageRadiusMeters: number
  estimatedSplDb: number
  targetSplDb: number
  differenceDb: number
  transformerLoadWatts: number | null
  meetsTarget: boolean
}
