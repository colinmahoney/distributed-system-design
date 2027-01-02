import productsData from '../data/products.json'
import { useCases } from '../data/useCases'
import type { CalculationResults, Density, DesignConfiguration, Loudspeaker, LoudspeakerConnectionOption, Recommendation, UseCase } from '../types'
import { averageLevel, buildLayout, estimateWallDrop, type LayoutRequest, planLayout } from './layout'

const products = productsData as Loudspeaker[]
const MIN_DIMENSION_METERS = 0.3
/** 2 ft. Closer than this, the coverage formula stops being useful. */
const MIN_DROP_METERS = 0.6096
/** A smaller change at the walls than this is not worth offering. */
const NOTICEABLE_WALL_CHANGE_DB = 0.3
/** Paging needs clear, low-cost coverage, so these simpler ranges are suggested for paging only. */
const PAGING_ONLY = /^(?!Control)/

export function getProducts(category?: Loudspeaker['category']): Loudspeaker[] {
  return category ? products.filter((product) => product.category === category) : products
}

export function searchProducts(speakers: Loudspeaker[], query: string): Loudspeaker[] {
  const searchTerm = query.trim().toLowerCase()
  return searchTerm
    ? speakers.filter((speaker) => speaker.model.toLowerCase().includes(searchTerm))
    : speakers
}

export function getProduct(id: string): Loudspeaker {
  return products.find((product) => product.id === id) ?? products[0]
}

export function getConnectionOption(product: Loudspeaker, label: string): LoudspeakerConnectionOption {
  const option = product.options.find((item) => item.label === label)
  if (!option) throw new Error(`Connection option "${label}" is not available for ${product.model}`)
  return option
}

function getUseCase(config: DesignConfiguration): UseCase {
  return useCases.find((item) => item.id === config.useCaseId) ?? useCases[0]
}

export function getTargetSpl(config: DesignConfiguration): number {
  return config.customTargetDb ?? getUseCase(config).targetSplDb
}

export function getDensity(config: DesignConfiguration): Density {
  return config.customDensity ?? getUseCase(config).density
}

export function isCustomPreset(config: DesignConfiguration): boolean {
  return Boolean(
    config.customPreset
    || config.customTargetDb !== null
    || config.customDensity !== null
    || config.customBassLimitHz !== undefined,
  )
}

export function getBassLimitHz(config: DesignConfiguration): number | null {
  return config.customBassLimitHz !== undefined ? config.customBassLimitHz : getUseCase(config).bassLimitHz
}

/** Height of the speakers above the listeners. */
function getDrop(config: DesignConfiguration): number {
  const { ceilingHeightMeters, pendantHeightMeters, listenerHeightMeters } = config.room
  return (config.category === 'ceiling' ? ceilingHeightMeters : pendantHeightMeters) - listenerHeightMeters
}

function getLayoutRequest(config: DesignConfiguration): LayoutRequest {
  return {
    // A zero dimension would ask for an infinite number of speakers.
    lengthMeters: Math.max(MIN_DIMENSION_METERS, config.room.lengthMeters),
    widthMeters: Math.max(MIN_DIMENSION_METERS, config.room.widthMeters),
    dropMeters: Math.max(MIN_DROP_METERS, getDrop(config)),
    arrangement: config.arrangement,
    density: getDensity(config),
    peopleAlongWalls: config.peopleAlongWalls,
  }
}

export type SplEstimator = (product: Loudspeaker, option: LoudspeakerConnectionOption) => number

/** Returns the average level of any model and connection in this room. */
export function createSplEstimator(config: DesignConfiguration): SplEstimator {
  const request = getLayoutRequest(config)
  const addedDb = new Map<string, number>()
  return (product, option) => {
    let added = addedDb.get(product.id)
    if (added === undefined) {
      added = planLayout(product, request).addedDb
      addedDb.set(product.id, added)
    }
    return Number(averageLevel(product.sensitivityDb, option.calculationWatts, request.dropMeters, added).toFixed(1))
  }
}

/** Returns how many of any model this room needs. */
export function createQuantityEstimator(config: DesignConfiguration): (product: Loudspeaker) => number {
  const request = getLayoutRequest(config)
  return (product) => planLayout(product, request).quantity
}

/** Models the tool may suggest: sold today, with a confirmed coverage angle and enough bass for the use. */
export function getSuggestableProducts(config: DesignConfiguration): Loudspeaker[] {
  const useCase = getUseCase(config)
  const bassLimitHz = getBassLimitHz(config)
  const allowAllCommercial = Boolean(config.customPreset) || useCase.id === 'paging'
  return getProducts(config.category).filter((product) => product.status === 'current'
    && !product.lifeSafety
    && !product.toConfirm.some((item) => item.includes('angle'))
    && (allowAllCommercial || !PAGING_ONLY.test(product.model))
    && (bassLimitHz === null || (product.lowestFrequencyHz !== null && product.lowestFrequencyHz <= bassLimitHz)))
}

/** Suggestable models with a tap or direct connection that reaches the target. Extra output is fine, since the system can be turned down. */
export function getSuitedProducts(config: DesignConfiguration): Loudspeaker[] {
  const target = getTargetSpl(config)
  const estimateSpl = createSplEstimator(config)
  return getSuggestableProducts(config).filter((product) => product.options.some((option) => estimateSpl(product, option) >= target))
}

/**
 * Recommends the model that reaches the target with the fewest speakers, then the least power.
 * Returns null if none reaches it, rather than suggesting a speaker that does not suit the room.
 */
export function getRecommendation(config: DesignConfiguration): Recommendation | null {
  const target = getTargetSpl(config)
  const estimateSpl = createSplEstimator(config)
  const estimateQuantity = createQuantityEstimator(config)
  const meeting = getSuggestableProducts(config).flatMap((product) => {
    const [option] = product.options
      .filter((item) => item.kind === 'transformer' && estimateSpl(product, item) >= target)
      .sort((a, b) => a.calculationWatts - b.calculationWatts)
    return option ? [{ product, option, quantity: estimateQuantity(product) }] : []
  }).sort((a, b) => a.quantity - b.quantity || a.option.calculationWatts - b.option.calculationWatts)
  if (meeting.length === 0) return null
  const [{ product, option }] = meeting
  return { productId: product.id, connectionOption: option.label, modelsMeetingTarget: meeting.length }
}

/** Points the design at the recommended model and tap, and clears any manual choices. */
export function applyRecommendation(config: DesignConfiguration): DesignConfiguration {
  // With no recommendation, the first model only keeps the design valid. hasSpeaker is false, so it is never shown.
  const [placeholder] = getProducts(config.category)
  const { productId, connectionOption } = getRecommendation(config)
    ?? { productId: placeholder.id, connectionOption: placeholder.options[0].label }
  return { ...config, productId, connectionOption, manualModelOverride: false, manualConnectionOverride: false }
}

export function calculateResults(config: DesignConfiguration): CalculationResults {
  const targetSplDb = getTargetSpl(config)
  const product = getProduct(config.productId)
  const connectionOption = getConnectionOption(product, config.connectionOption)
  const layoutWith = (peopleAlongWalls: boolean) => {
    const request = { ...getLayoutRequest(config), peopleAlongWalls }
    const layout = buildLayout(planLayout(product, request))
    return { layout, wallDropDb: estimateWallDrop(product.coverageAngleDeg, request, layout.positions) }
  }
  const standard = layoutWith(false)
  const towardWalls = layoutWith(true)
  const { layout, wallDropDb } = config.peopleAlongWalls ? towardWalls : standard
  const estimatedSplDb = createSplEstimator(config)(product, connectionOption)
  const differenceDb = Number((estimatedSplDb - targetSplDb).toFixed(1))
  const recommendation = getRecommendation(config)
  const loadWatts = connectionOption.watts === null ? null : layout.quantity * connectionOption.watts

  return {
    ...layout,
    recommendation,
    fitsDirectOnly: recommendation === null && getSuitedProducts(config).length > 0,
    hasSpeaker: recommendation !== null || config.manualModelOverride,
    estimatedSplDb,
    targetSplDb,
    differenceDb,
    transformerLoadWatts: loadWatts === null ? null : Number(loadWatts.toFixed(1)),
    amplifierWatts: Math.ceil(Number(((loadWatts ?? layout.quantity * connectionOption.calculationWatts) * 1.2).toFixed(6))),
    wallDropDb,
    wallOptionHelps: (standard.wallDropDb ?? 0) - (towardWalls.wallDropDb ?? 0) >= NOTICEABLE_WALL_CHANGE_DB,
    heightTooLow: getDrop(config) < MIN_DROP_METERS - 1e-9,
    meetsTarget: differenceDb >= 0,
  }
}
