import { describe, expect, it } from 'vitest'
import { useCases } from '../data/useCases'
import { METERS_PER_FOOT } from '../utils/units'
import { applyRecommendation, calculateResults, getBassLimitHz, getConnectionOption, getProduct, getProducts, getRecommendation, getSuggestableProducts, getSuitedProducts, isCustomPreset, searchProducts } from './calculations'
import programResults from './dsd-program-results.json'
import reference from './dsd-reference.json'
import { describeAmplifier, directAmplifierNote } from './power'
import type { Density, DesignConfiguration } from '../types'

const feet = (value: number) => value * METERS_PER_FOOT
const room = (length: number, width: number, height: number) => ({
  lengthMeters: feet(length), widthMeters: feet(width), ceilingHeightMeters: feet(height), pendantHeightMeters: feet(height), listenerHeightMeters: feet(4),
})

const config: DesignConfiguration = {
  project: { name: 'Test', date: '2026-01-01' },
  units: 'imperial',
  room: room(24, 24, 9),
  category: 'ceiling',
  useCaseId: 'background',
  customTargetDb: null,
  productId: 'control-416c-t',
  connectionOption: '15W tap',
  arrangement: 'square',
  customDensity: null,
  peopleAlongWalls: false,
  showCoverage: true,
  manualModelOverride: false,
  manualConnectionOverride: false,
}

describe('DSD 3.9 formulas', () => {
  // The reference comes from a port of the compiled DSD 3.9 program, using this app's corrected speaker data.
  it.each(reference)('matches $productId in a $lengthFeet x $widthFeet x $ceilingFeet ft room, $arrangement $density', (item) => {
    const results = calculateResults({
      ...config,
      room: room(item.lengthFeet, item.widthFeet, item.ceilingFeet),
      productId: item.productId,
      connectionOption: item.connectionOption,
      arrangement: item.arrangement as DesignConfiguration['arrangement'],
      customDensity: item.density as Density,
    })
    expect(results.quantity).toBe(item.quantity)
    expect(results.positions).toHaveLength(item.quantity)
    expect(results.estimatedSplDb).toBeCloseTo(item.averageSplDb, 1)
    expect(results.positions[0].x / METERS_PER_FOOT).toBeCloseTo(item.firstFromSideWallFeet, 2)
    expect(results.positions[0].y / METERS_PER_FOOT).toBeCloseTo(item.firstFromEndWallFeet, 2)
  })
})

describe('results from running DSD 3.9.0', () => {
  // DSD 3.9 shows one decimal place, so distances may differ by a little over half of that.
  it.each(programResults)('matches $test, $productId', (item) => {
    const design = {
      ...config,
      room: room(item.lengthFeet, item.widthFeet, item.speakerFeet),
      category: getProduct(item.productId).category,
      productId: item.productId,
      connectionOption: item.connectionOption,
      arrangement: item.arrangement as DesignConfiguration['arrangement'],
      customDensity: item.density as Density,
    }
    const results = calculateResults(design)
    expect(results.quantity).toBe(item.quantity)
    expect(Math.abs(Math.min(...results.positions.map(({ x }) => x)) / METERS_PER_FOOT - item.firstFromSideWallFeet)).toBeLessThan(0.06)
    expect(Math.abs(Math.min(...results.positions.map(({ y }) => y)) / METERS_PER_FOOT - item.firstFromEndWallFeet)).toBeLessThan(0.06)
    // Where this app corrects DSD 3.9's data, dsdData holds the figure that DSD 3.9 appears to use.
    const { sensitivityDb } = getProduct(item.productId)
    const watts = getProduct(item.productId).options.find(({ label }) => label === item.connectionOption)!.calculationWatts
    const dataDifferenceDb = (item.dsdData?.sensitivityDb ?? sensitivityDb) - sensitivityDb + 10 * Math.log10((item.dsdData?.watts ?? watts) / watts)
    expect(Math.abs(results.estimatedSplDb + dataDifferenceDb - item.averageSplDb)).toBeLessThan(0.1)

    // Taken from the saved reports, which cover some of the tests.
    if (!item.report) return
    const places = (values: number[]) => [...new Set(values.map((value) => (value / METERS_PER_FOOT).toFixed(4)))].map(Number).sort((a, b) => a - b)
    const rows = places(results.positions.map(({ x }) => x))
    const columns = places(results.positions.map(({ y }) => y))
    expect([rows.length, columns.length]).toEqual([item.report.rows, item.report.columns])
    if (rows.length > 1) expect(Math.abs(rows[1] - rows[0] - item.report.rowSpacingFeet)).toBeLessThan(0.06)
    if (columns.length > 1) expect(Math.abs(columns[1] - columns[0] - item.report.columnSpacingFeet)).toBeLessThan(0.06)
    expect(results.levelVariationDb).toBe(item.report.levelVariationDb)
    // This app rounds the amplifier up to a whole watt.
    expect(results.amplifierWatts).toBe(Math.ceil(item.report.amplifierWatts))
  })
})

describe('placement near the walls', () => {
  it('keeps the same speakers and moves them outward', () => {
    const standard = calculateResults(config)
    const adjusted = calculateResults({ ...config, peopleAlongWalls: true })
    expect(standard.wallOptionHelps).toBe(true)
    expect(adjusted.quantity).toBe(standard.quantity)
    expect(adjusted.positions[0].x).toBeLessThan(standard.positions[0].x)
    expect(adjusted.wallDropDb!).toBeLessThan(standard.wallDropDb!)
  })

  it('never makes the walls quieter', () => {
    for (let length = 14; length <= 80; length += 6) {
      for (const width of [12, 19, 27, 38]) {
        const next = { ...config, room: room(length, width, 10) }
        const standard = calculateResults(next).wallDropDb!
        expect(calculateResults({ ...next, peopleAlongWalls: true }).wallDropDb!).toBeLessThanOrEqual(standard + 0.05)
      }
    }
  })
})

describe('speaker data', () => {
  it('keeps every speaker inside the room', () => {
    for (const product of getProducts()) {
      for (const arrangement of ['square', 'hexagonal'] as const) {
        const { positions } = calculateResults({ ...config, room: room(33, 21, 11), arrangement, category: product.category, productId: product.id, connectionOption: product.options[0].label })
        expect(positions.every(({ x, y }) => x > 0 && x < feet(21) && y > 0 && y < feet(33))).toBe(true)
      }
    }
  })

  it('has usable figures and unique ids for every model', () => {
    const products = getProducts()
    expect(new Set(products.map((product) => product.id)).size).toBe(products.length)
    for (const product of products) {
      expect(product.coverageAngleDeg).toBeGreaterThan(50)
      expect(product.sensitivityDb).toBeGreaterThan(80)
      expect(product.options.every((option) => option.calculationWatts > 0)).toBe(true)
      expect(new Set(product.options.map((option) => option.label)).size).toBe(product.options.length)
    }
  })

  it('corrects the errors found in DSD 3.9', () => {
    const watts = (id: string, label: string) => getProduct(id).options.find((option) => option.label === label)?.calculationWatts
    expect(watts('css8004', '1.3W tap')).toBe(1.3)
    expect(watts('control-226c-t', '68W tap')).toBe(68)
    expect(getProduct('lct-81-c-t').sensitivityDb).toBe(96)
    expect(getProduct('control-67hc').category).toBe('pendant')
  })

  it('searches model names case-insensitively and ignores surrounding whitespace', () => {
    expect(searchProducts(getProducts('ceiling'), '  control 12c/t ').map((item) => item.model)).toEqual(['Control 12C/T'])
  })
})

describe('recommendations', () => {
  it.each(useCases.map((item) => item.id))('recommends a tap that reaches the %s target', (useCaseId) => {
    const recommended = applyRecommendation({ ...config, useCaseId })
    expect(getRecommendation(recommended)).not.toBeNull()
    expect(calculateResults(recommended).meetsTarget).toBe(true)
  })

  it('only suggests current models with confirmed angles and enough bass', () => {
    for (const { id, bassLimitHz } of useCases) {
      for (const category of ['ceiling', 'pendant'] as const) {
        const products = getSuggestableProducts({ ...config, category, useCaseId: id })
        expect(products.length).toBeGreaterThan(0)
        expect(products.every((product) => product.status === 'current' && !product.lifeSafety && product.category === category)).toBe(true)
        if (bassLimitHz !== null) expect(products.every((product) => product.lowestFrequencyHz! <= bassLimitHz)).toBe(true)
      }
    }
  })

  it.each(useCases.map((item) => item.id))('lists the recommended model among those that suit %s', (useCaseId) => {
    for (const [length, width, height] of [[24, 24, 9], [49, 35, 9], [60, 40, 14]]) {
      const recommended = applyRecommendation({ ...config, useCaseId, room: room(length, width, height) })
      const suited = getSuitedProducts(recommended).map((product) => product.id)
      expect(suited).toContain(getRecommendation(recommended)?.productId)
    }
  })

  it('drops models that cannot reach the target, but not those that exceed it', () => {
    const quiet = { ...config, useCaseId: 'background', customTargetDb: 50 }
    expect(getSuitedProducts(quiet)).toEqual(getSuggestableProducts(quiet))
    expect(getSuitedProducts({ ...quiet, customTargetDb: 115 })).toEqual([])
  })

  it('suggests the simpler ranges for paging only', () => {
    const hasSimple = (useCaseId: string) => getSuggestableProducts({ ...config, useCaseId }).some((product) => !product.model.startsWith('Control'))
    expect(hasSimple('paging')).toBe(true)
    expect(hasSimple('background')).toBe(false)
  })

  it('needs no more speakers than any other suggestable model that reaches the target', () => {
    const recommended = applyRecommendation({ ...config, useCaseId: 'foreground' })
    const { quantity } = calculateResults(recommended)
    for (const product of getSuggestableProducts(recommended)) {
      for (const option of product.options.filter((item) => item.kind === 'transformer')) {
        const other = calculateResults({ ...recommended, productId: product.id, connectionOption: option.label })
        if (other.meetsTarget) expect(other.quantity).toBeGreaterThanOrEqual(quantity)
      }
    }
  })

  it('uses a custom target in place of the use case target', () => {
    const results = calculateResults(applyRecommendation({ ...config, customTargetDb: 88 }))
    expect(results.targetSplDb).toBe(88)
    expect(results.estimatedSplDb).toBeGreaterThanOrEqual(88)
  })

  it.each(['ceiling', 'pendant'] as const)('recommends nothing when no %s model reaches the target', (category) => {
    const design = applyRecommendation({ ...config, category, customTargetDb: 130 })
    expect(getRecommendation(design)).toBeNull()
    expect(calculateResults(design)).toMatchObject({ recommendation: null, hasSpeaker: false, fitsDirectOnly: false })
  })

  it('recommends nothing, without an error, when no model has enough bass', () => {
    const highEnergy = useCases.find((item) => item.id === 'high-energy')!
    const { bassLimitHz } = highEnergy
    highEnergy.bassLimitHz = 1
    try {
      const design = applyRecommendation({ ...config, useCaseId: 'high-energy', connectionOption: '' })
      expect(calculateResults(design)).toMatchObject({ recommendation: null, hasSpeaker: false })
    } finally {
      highEnergy.bassLimitHz = bassLimitHz
    }
  })

  it('says when only a direct connection reaches the target', () => {
    const design = applyRecommendation({ ...config, category: 'pendant', useCaseId: 'high-energy', room: room(40, 26, 20) })
    expect(calculateResults(design)).toMatchObject({ recommendation: null, hasSpeaker: false, fitsDirectOnly: true })
  })

  it('keeps a model the user picked, even when nothing is recommended', () => {
    const results = calculateResults({ ...config, customTargetDb: 130, manualModelOverride: true })
    expect(results).toMatchObject({ recommendation: null, hasSpeaker: true, meetsTarget: false })
  })

  it('detects custom presets and honors customBassLimitHz and commercial series inclusion', () => {
    expect(isCustomPreset(config)).toBe(false)
    expect(getBassLimitHz(config)).toBe(100)
    expect(isCustomPreset({ ...config, customPreset: true })).toBe(true)
    expect(isCustomPreset({ ...config, customDensity: 'edge' })).toBe(true)
    expect(isCustomPreset({ ...config, customBassLimitHz: null })).toBe(true)

    const limited80 = { ...config, customPreset: true, customBassLimitHz: 80 }
    expect(getBassLimitHz(limited80)).toBe(80)
    expect(getSuggestableProducts(limited80).every((product) => product.lowestFrequencyHz !== null && product.lowestFrequencyHz <= 80)).toBe(true)

    const noLimit = { ...config, customPreset: true, customBassLimitHz: null }
    expect(getBassLimitHz(noLimit)).toBeNull()
    expect(getSuggestableProducts(noLimit).some((product) => !product.model.startsWith('Control'))).toBe(true)
  })
})

describe('results', () => {
  it('sizes the amplifier for a direct connection from the rated power, and flags uncertain ratings', () => {
    const describe = (productId: string) => {
      const design = { ...config, productId, category: getProduct(productId).category, connectionOption: '8 ohms direct' }
      const results = calculateResults(design)
      return { results, ...describeAmplifier(results, getConnectionOption(getProduct(productId), '8 ohms direct')) }
    }
    const { results, label, value } = describe('control-68hp')
    expect(results.transformerLoadWatts).toBeNull()
    expect(results.amplifierWatts).toBe(results.quantity * 180)
    expect(label).toBe('Min. amp power (rated + 20% headroom)')
    expect(value).toBe(`${results.quantity} × 150 W + 20% = ${results.quantity * 180} W total`)
    expect(describeAmplifier(results, getConnectionOption(getProduct('control-68hp'), '8 ohms direct'), 'guided')).toEqual({
      label: 'Recommended amplifier power',
      value: `${results.quantity * 180} W total (${results.quantity} × 150 W plus 20%)`,
    })
    expect(directAmplifierNote(getProduct('control-68hp'), 'expert')).toBe('Verify series/parallel wiring and total channel impedance load.')
    expect(directAmplifierNote(getProduct('control-68hp'), 'guided')).not.toContain('to be confirmed')
    expect(directAmplifierNote(getProduct('control-226c-t'), 'expert')).toContain('to be confirmed')
    expect(directAmplifierNote(getProduct('control-226c-t'), 'guided')).toContain('to be confirmed')
  })

  it('calculates transformer load and amplifier size', () => {
    const results = calculateResults(config)
    expect(results.transformerLoadWatts).toBe(results.quantity * 15)
    expect(results.amplifierWatts).toBe(Math.ceil(results.quantity * 15 * 1.2))
  })

  it('does not treat direct impedance as a transformer load', () => {
    const results = calculateResults({ ...config, productId: 'control-42c', connectionOption: '16 ohms direct' })
    expect(results.transformerLoadWatts).toBeNull()
    // Sized from the rated power, not from the 16 ohms.
    const { calculationWatts } = getConnectionOption(getProduct('control-42c'), '16 ohms direct')
    expect(results.amplifierWatts).toBe(Math.ceil(results.quantity * calculationWatts * 1.2))
  })

  it('stays finite when a room dimension is zero or the ceiling is below the listeners', () => {
    const flat = calculateResults({ ...config, room: { ...config.room, widthMeters: 0 } })
    expect(Number.isFinite(flat.quantity)).toBe(true)
    const low = calculateResults({ ...config, room: { ...config.room, ceilingHeightMeters: 1 } })
    expect(low.heightTooLow).toBe(true)
    expect(Number.isFinite(low.estimatedSplDb)).toBe(true)
  })
})
