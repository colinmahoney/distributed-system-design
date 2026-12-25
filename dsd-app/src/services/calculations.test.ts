import { describe, expect, it } from 'vitest'
import { applyRecommendation, calculateResults, generateLayout, getProduct, getProducts, getRecommendation, searchProducts } from './calculations'
import type { DesignConfiguration } from '../types'

const config: DesignConfiguration = {
  project: { name: 'Test', date: '2026-01-01' },
  units: 'imperial',
  room: { lengthMeters: 7.3152, widthMeters: 7.3152, ceilingHeightMeters: 2.7432, pendantHeightMeters: 2.7432 },
  category: 'ceiling',
  useCaseId: 'background',
  customTargetDb: null,
  productId: 'control-12c-t',
  connectionOption: '15W tap',
  arrangement: 'square',
  showCoverage: true,
  manualModelOverride: false,
  manualConnectionOverride: false,
}

describe('demonstration calculation engine', () => {
  it('generates deterministic square layouts', () => {
    const layout = generateLayout(7.3, 7.3, 'square', 16)
    expect(layout.quantity).toBeGreaterThanOrEqual(16)
    expect(layout.positions).toHaveLength(layout.quantity)
  })

  it('generates staggered hexagonal layouts', () => {
    const layout = generateLayout(7.3, 7.3, 'hexagonal', 12)
    const oddRow = layout.positions.filter((position) => position.row === 1)
    expect(oddRow.length).toBeGreaterThan(0)
  })

  it('calculates transformer load', () => {
    const results = calculateResults(config)
    expect(results.transformerLoadWatts).toBe(results.quantity * 15)
  })

  it('uses the source-listed models and their connection choices', () => {
    expect(getProducts('ceiling').length).toBeGreaterThan(30)
    expect(getProducts('pendant').length).toBeGreaterThan(0)
    expect(getProduct('control-12c-t').options.map((option) => option.label)).toContain('8 ohms direct')
  })

  it('searches model names case-insensitively and ignores surrounding whitespace', () => {
    expect(searchProducts(getProducts('ceiling'), '  control 12c/t ').map((item) => item.model))
      .toEqual(['Control 12C/T'])
  })

  it('does not treat direct impedance as a transformer load', () => {
    const direct: DesignConfiguration = {
      ...config,
      productId: 'control-42c',
      connectionOption: '16 ohms direct',
    }
    expect(calculateResults(direct).transformerLoadWatts).toBeNull()
  })

  it('preserves manual model and connection selections', () => {
    const manual: DesignConfiguration = {
      ...config,
      productId: 'control-14c-t',
      connectionOption: '25W tap',
      manualModelOverride: true,
      manualConnectionOverride: true,
    }
    const results = calculateResults(manual)
    expect(getProduct(manual.productId).model).toBe('Control 14C/T')
    expect(results.transformerLoadWatts).toBe(results.quantity * 25)
  })

  it('restores a valid recommended model and connection choice', () => {
    const recommendation = getRecommendation(config)
    const product = getProduct(recommendation.productId)
    expect(product.category).toBe(config.category)
    expect(product.options.some((option) => option.label === recommendation.connectionOption)).toBe(true)
  })

  it('puts more speakers along the longer side of the room', () => {
    const columnsAndRows = (length: number, width: number) => {
      const { positions } = generateLayout(length, width, 'square', 8)
      return [Math.max(...positions.map((item) => item.column)) + 1, Math.max(...positions.map((item) => item.row)) + 1]
    }
    expect(columnsAndRows(12.192, 6.096)).toEqual([2, 4])
    expect(columnsAndRows(6.096, 12.192)).toEqual([4, 2])
  })

  it.each(['background', 'speech', 'foreground', 'high-energy'])('recommends a tap that reaches the %s target', (useCaseId) => {
    const recommended = applyRecommendation({ ...config, useCaseId })
    expect(getRecommendation(recommended).meetsTarget).toBe(true)
    expect(calculateResults(recommended).meetsTarget).toBe(true)
  })

  it('uses a custom target in place of the use case target', () => {
    const recommended = applyRecommendation({ ...config, customTargetDb: 88 })
    const results = calculateResults(recommended)
    expect(results.targetSplDb).toBe(88)
    expect(results.estimatedSplDb).toBeGreaterThanOrEqual(88)
  })

  it('says so when no listed model reaches the target', () => {
    const recommended = applyRecommendation({ ...config, category: 'pendant', useCaseId: 'high-energy' })
    expect(getRecommendation(recommended).meetsTarget).toBe(false)
    expect(calculateResults(recommended).meetsTarget).toBe(false)
  })

  it('stays finite when a room dimension is zero', () => {
    const results = calculateResults({ ...config, room: { ...config.room, widthMeters: 0 } })
    expect(Number.isFinite(results.quantity)).toBe(true)
  })
})
