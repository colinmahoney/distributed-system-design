import productsData from '../data/products.json'
import { useCases } from '../data/useCases'
import type { CalculationResults, DesignConfiguration, LayoutResult, Loudspeaker, LoudspeakerConnectionOption, LoudspeakerPosition, Recommendation } from '../types'

const products = productsData as Loudspeaker[]
const MIN_DIMENSION_METERS = 0.3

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

export function generateLayout(
  roomLength: number,
  roomWidth: number,
  arrangement: DesignConfiguration['arrangement'],
  quantity: number,
): { quantity: number; positions: LoudspeakerPosition[]; spacingX: number; spacingY: number } {
  // Columns run across the width, so a wider room needs more of them. The epsilon absorbs unit-conversion rounding.
  const columns = Math.max(1, Math.ceil(Math.sqrt(quantity * roomWidth / roomLength) - 1e-9))
  const rows = Math.max(1, Math.ceil(quantity / columns))
  const actualQuantity = rows * columns
  const spacingX = roomWidth / (columns + 1)
  const spacingY = roomLength / (rows + 1)
  const positions: LoudspeakerPosition[] = []

  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      if (positions.length >= actualQuantity) break
      const stagger = arrangement === 'hexagonal' && row % 2 === 1
      let x = spacingX * (column + 1)
      if (stagger) x += spacingX * 0.5
      if (x > roomWidth - 0.15) x = roomWidth - 0.15
      positions.push({ x, y: spacingY * (row + 1), row, column })
    }
  }
  return { quantity: actualQuantity, positions, spacingX, spacingY }
}

function getMountingHeight(config: DesignConfiguration): number {
  return config.category === 'ceiling' ? config.room.ceilingHeightMeters : config.room.pendantHeightMeters
}

function getUseCase(config: DesignConfiguration) {
  return useCases.find((item) => item.id === config.useCaseId) ?? useCases[0]
}

export function getTargetSpl(config: DesignConfiguration): number {
  return config.customTargetDb ?? getUseCase(config).targetSplDb
}

function getCoverageLayout(config: DesignConfiguration): LayoutResult {
  // A zero dimension would ask for an infinite number of speakers.
  const length = Math.max(MIN_DIMENSION_METERS, config.room.lengthMeters)
  const width = Math.max(MIN_DIMENSION_METERS, config.room.widthMeters)
  const demoCoverageAngle = config.category === 'ceiling' ? 100 : 120
  const angleRadians = demoCoverageAngle * Math.PI / 180
  const coverageRadiusMeters = Math.max(0.5, getMountingHeight(config) * Math.tan(angleRadians / 2))
  const coverageArea = Math.PI * coverageRadiusMeters * coverageRadiusMeters
  const quantityEstimate = Math.max(4, Math.ceil(length * width / Math.max(coverageArea * 0.72, 5)))
  return { ...generateLayout(length, width, config.arrangement, quantityEstimate), coverageRadiusMeters }
}

/** Returns the illustrative SPL of any connection option in this room. */
export function createSplEstimator(config: DesignConfiguration): (option: LoudspeakerConnectionOption) => number {
  const height = getMountingHeight(config)
  const { quantity } = getCoverageLayout(config)
  return (option) => {
    // Direct-ohm options use a fixed demo-only wattage baseline for the illustrative SPL estimate.
    const demoWatts = option.watts ?? 15
    const estimate = 86 + 10 * Math.log10(demoWatts / 7.5) - height * 0.8 - (quantity > 12 ? 1.5 : 0)
    return Number(estimate.toFixed(1))
  }
}

/** Recommends the first listed model with a tap that reaches the target, or the closest one if none does. */
export function getRecommendation(config: DesignConfiguration): Recommendation {
  const target = getTargetSpl(config)
  const estimateSpl = createSplEstimator(config)
  let closest: { productId: string; connectionOption: string; spl: number } | undefined

  for (const product of getProducts(config.category)) {
    for (const option of product.options) {
      if (option.kind !== 'transformer') continue
      const spl = estimateSpl(option)
      if (spl >= target) return { productId: product.id, connectionOption: option.label, meetsTarget: true }
      if (!closest || spl > closest.spl) closest = { productId: product.id, connectionOption: option.label, spl }
    }
  }
  if (!closest) throw new Error(`No transformer models are listed for ${config.category} mounting`)
  return { productId: closest.productId, connectionOption: closest.connectionOption, meetsTarget: false }
}

/** Points the design at the recommended model and tap, and clears any manual choices. */
export function applyRecommendation(config: DesignConfiguration): DesignConfiguration {
  const { productId, connectionOption } = getRecommendation(config)
  return { ...config, productId, connectionOption, manualModelOverride: false, manualConnectionOverride: false }
}

export function calculateResults(config: DesignConfiguration): CalculationResults {
  const targetSplDb = getTargetSpl(config)
  const connectionOption = getConnectionOption(getProduct(config.productId), config.connectionOption)
  const layout = getCoverageLayout(config)
  const estimatedSplDb = createSplEstimator(config)(connectionOption)
  const differenceDb = Number((estimatedSplDb - targetSplDb).toFixed(1))

  return {
    ...layout,
    recommendation: getRecommendation(config),
    estimatedSplDb,
    targetSplDb,
    differenceDb,
    transformerLoadWatts: connectionOption.watts === null
      ? null
      : Number((layout.quantity * connectionOption.watts).toFixed(1)),
    meetsTarget: differenceDb >= 0,
  }
}
