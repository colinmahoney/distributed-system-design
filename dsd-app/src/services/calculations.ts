import productsData from '../data/products.json'
import { useCases } from '../data/useCases'
import type { CalculationResults, DesignConfiguration, Loudspeaker, LoudspeakerConnectionOption, LoudspeakerPosition, Recommendation } from '../types'

const products = productsData as Loudspeaker[]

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

export function getInitialSpeakerChoice(category: Loudspeaker['category']): { product: Loudspeaker; option: LoudspeakerConnectionOption } {
  const categoryProducts = getProducts(category)
  const product = categoryProducts.find((item) => item.options.some((option) => option.kind === 'transformer'))
    ?? categoryProducts[0]
  return { product, option: product.options[0] }
}

export function generateLayout(
  roomLength: number,
  roomWidth: number,
  arrangement: DesignConfiguration['arrangement'],
  quantity: number,
): { quantity: number; positions: LoudspeakerPosition[]; spacingX: number; spacingY: number } {
  const columns = Math.max(1, Math.ceil(Math.sqrt(quantity * roomLength / roomWidth)))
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

export function getRecommendation(config: DesignConfiguration): Recommendation {
  const area = config.room.lengthMeters * config.room.widthMeters
  const useCase = useCases.find((item) => item.id === config.useCaseId) ?? useCases[0]
  const categoryProducts = getProducts(config.category)
  const transformerProducts = categoryProducts.filter((candidate) =>
    candidate.options.some((option) => option.kind === 'transformer'))
  const candidates = transformerProducts.length > 0 ? transformerProducts : categoryProducts
  const product = candidates[Math.min(area > 55 ? 1 : 0, candidates.length - 1)]
  const transformerOptions = product.options.filter((option) => option.kind === 'transformer')
  const optionIndex = useCase.targetSplDb >= 95 ? 2 : useCase.targetSplDb >= 85 ? 1 : 0
  const option = transformerOptions[Math.min(optionIndex, transformerOptions.length - 1)] ?? product.options[0]
  const coverageFactor = config.category === 'ceiling' ? 7.5 : 9
  const quantityEstimate = Math.max(4, Math.ceil(area / coverageFactor))
  const layout = generateLayout(config.room.lengthMeters, config.room.widthMeters, config.arrangement, quantityEstimate)

  return {
    productId: product.id,
    connectionOption: option.label,
    quantity: layout.quantity,
    arrangement: config.arrangement,
    reasoning: 'Demonstration recommendation based on room area, category, and use-case placeholder target.',
  }
}

export function calculateResults(config: DesignConfiguration): CalculationResults {
  const product = getProduct(config.productId)
  const useCase = useCases.find((item) => item.id === config.useCaseId) ?? useCases[0]
  const height = config.category === 'ceiling'
    ? config.room.ceilingHeightMeters
    : config.room.pendantHeightMeters
  const area = config.room.lengthMeters * config.room.widthMeters
  const connectionOption = getConnectionOption(product, config.connectionOption)
  const demoCoverageAngle = config.category === 'ceiling' ? 100 : 120
  const angleRadians = demoCoverageAngle * Math.PI / 180
  const coverageRadius = Math.max(0.5, height * Math.tan(angleRadians / 2))
  const coverageArea = Math.PI * coverageRadius * coverageRadius
  const quantityEstimate = Math.max(4, Math.ceil(area / Math.max(coverageArea * 0.72, 5)))
  const layout = generateLayout(config.room.lengthMeters, config.room.widthMeters, config.arrangement, quantityEstimate)

  // Direct-ohm options use a fixed demo-only wattage baseline for the illustrative SPL estimate.
  const demoWatts = connectionOption.watts ?? 15
  const estimatedSpl = 86 + 10 * Math.log10(demoWatts / 7.5) - height * 0.8 - (layout.quantity > 12 ? 1.5 : 0)
  const roundedSpl = Number(estimatedSpl.toFixed(1))
  const difference = Number((roundedSpl - useCase.targetSplDb).toFixed(1))
  const recommendation = getRecommendation(config)

  return {
    recommendation,
    quantity: layout.quantity,
    positions: layout.positions,
    spacingX: layout.spacingX,
    spacingY: layout.spacingY,
    coverageRadiusMeters: coverageRadius,
    estimatedSplDb: roundedSpl,
    targetSplDb: useCase.targetSplDb,
    differenceDb: difference,
    transformerLoadWatts: connectionOption.kind === 'transformer'
      ? layout.quantity * (connectionOption.watts ?? 0)
      : null,
    meetsTarget: difference >= 0,
  }
}
