export type UnitSystem = 'imperial' | 'metric'
export type LoudspeakerCategory = 'ceiling' | 'pendant'
export type Arrangement = 'square' | 'hexagonal'
export type Density = 'maximum' | 'minimum' | 'edge' | 'edge-1.4' | 'edge-2'
export type ProductStatus = 'current' | 'limited' | 'discontinued'

export interface Project {
  name: string
  date: string
}

export interface Room {
  lengthMeters: number
  widthMeters: number
  ceilingHeightMeters: number
  pendantHeightMeters: number
  /** Ear height, which sets how far sound travels before people hear it. */
  listenerHeightMeters: number
}

export interface Loudspeaker {
  id: string
  model: string
  category: LoudspeakerCategory
  status: ProductStatus
  /** DSD 3.9's -6 dB angle at listener height. It is narrower than the angle on product pages, which must not be used for spacing. */
  coverageAngleDeg: number
  /** 1 W at 1 m. */
  sensitivityDb: number
  /** Published -10 dB limit. Null for models no longer sold. */
  lowestFrequencyHz: number | null
  /** Voice-alarm versions are listed but never suggested. */
  lifeSafety: boolean
  /** Open questions for JBL engineering. */
  toConfirm: string[]
  options: LoudspeakerConnectionOption[]
  source: string
}

export interface LoudspeakerConnectionOption {
  label: string
  kind: 'transformer' | 'direct'
  watts: number | null
  impedanceOhms: number | null
  /** Power used for level calculations: the tap, or the rated power of a direct connection. */
  calculationWatts: number
}

export interface UseCase {
  id: string
  name: string
  /** Plain-language wording for the guided route. */
  plainName: string
  /** Plain-language loudness cue for Guided Step 3. */
  loudnessCue: string
  /** Plain-language coverage consistency cue for Guided Step 3. */
  coverageCue: string
  examples: string
  /** What goes wrong if the system cannot reach the target. */
  tooQuiet: string
  targetSplDb: number
  /** Starting density. Experts can change it. */
  density: Density
  /** The speaker must reach at least this low to be suggested. Null when bass does not matter. */
  bassLimitHz: number | null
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
  /** Replaces the use case's density when an expert sets their own. */
  customDensity: Density | null
  /** True when Expert mode's Application preset is set to Custom. */
  customPreset?: boolean
  /** Replaces the use case's LF limit when defined; null disables LF filtering. */
  customBassLimitHz?: number | null
  /** Moves the same speakers nearer the walls, for booths, wall seating or shelving. */
  peopleAlongWalls: boolean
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
  modelsMeetingTarget: number
}

export interface LayoutResult {
  quantity: number
  positions: LoudspeakerPosition[]
  /** Rows run along the longer side of the room. */
  rowsAlong: 'length' | 'width'
  /** True when every second row is offset by half a space. */
  staggered: boolean
  coverageRadiusMeters: number
  /** Expected variation from place to place, from the density setting. */
  levelVariationDb: number
}

export interface CalculationResults extends LayoutResult {
  /** Null when no suitable model reaches the target on a transformer tap. */
  recommendation: Recommendation | null
  /** Nothing is recommended, but a suitable model reaches the target on a direct connection. */
  fitsDirectOnly: boolean
  /** False when nothing is recommended and the user has not picked a model. The speaker and its results must not be shown. */
  hasSpeaker: boolean
  estimatedSplDb: number
  targetSplDb: number
  differenceDb: number
  transformerLoadWatts: number | null
  /** Transformer load plus 20%, or the speakers' rated power plus 20% for a direct connection, as DSD 3.9 does. */
  amplifierWatts: number
  /** Estimated drop in the outer 3 ft compared with the middle. Null when the plan is too large to estimate. */
  wallDropDb: number | null
  /** True when moving speakers toward the walls would make a noticeable difference. */
  wallOptionHelps: boolean
  /** The speakers are too close to ear height for the results to mean anything. */
  heightTooLow: boolean
  meetsTarget: boolean
}
