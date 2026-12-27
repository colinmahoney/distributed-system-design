import { describe, expect, it } from 'vitest'
import { getProducts } from './calculations'
import { groupModels } from './modelGroups'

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
})
