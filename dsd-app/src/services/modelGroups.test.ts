import { describe, expect, it } from 'vitest'
import { getProduct, getProducts } from './calculations'
import { groupModels, suitsTarget } from './modelGroups'

describe('model groups', () => {
  it('puts every model in exactly one group', () => {
    const models = getProducts('ceiling')
    const grouped = groupModels(models).flatMap((group) => group.models.map((model) => model.id))
    expect(grouped).toHaveLength(models.length)
    expect(new Set(grouped).size).toBe(models.length)
  })

  it('labels groups by their range of model numbers', () => {
    const labels = groupModels(getProducts('ceiling')).map((group) => group.label)
    expect(labels[0]).toBe('Control 12–18')
    expect(labels).toContain('Control 412–418')
  })

  it('leaves out models that are too quiet or far too loud', () => {
    const model = getProduct('control-12c-t')
    expect(suitsTarget(model, 75, () => 78)).toBe(true)
    expect(suitsTarget(model, 75, () => 74.9)).toBe(false)
    expect(suitsTarget(model, 75, () => 83.1)).toBe(false)
  })
})
