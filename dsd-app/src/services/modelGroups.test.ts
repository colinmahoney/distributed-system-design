import { describe, expect, it } from 'vitest'
import { getProducts } from './calculations'
import { groupModels, modelFamily } from './modelGroups'

describe('model groups', () => {
  it('puts every ceiling and pendant model in exactly one known product family', () => {
    for (const category of ['ceiling', 'pendant'] as const) {
      const models = getProducts(category)
      const grouped = groupModels(models).flatMap((group) => group.models.map((model) => model.id))
      expect(grouped).toHaveLength(models.length)
      expect(new Set(grouped).size).toBe(models.length)
      for (const model of models) {
        expect(modelFamily(model), `${model.model} should match a known family`).not.toBe('other')
      }
    }
  })

  it('groups ceiling models using JBL Pro marketing family names in catalog order', () => {
    const groups = groupModels(getProducts('ceiling'))
    expect(groups.map((group) => [group.label, group.models.length])).toEqual([
      ['Control 400 Standard Coverage Series', 9],
      ['Control 400 Enhanced Coverage Series', 5],
      ['Control 400 Premium Coverage Series', 5],
      ['Control 200 Series Medium-Format', 3],
      ['Control 300 Series Large-Format', 6],
      ['Control 10 Series Small-Format', 4],
      ['Control 20 Series Small-Format', 8],
      ['Control 40 Series Constant-Directivity', 5],
      ['LCT Lay-In Ceiling-Tile Speakers', 1],
      ['CSS Commercial Series', 3],
      ['8100 Series with Stylized Grille', 2],
    ])
    const cssGroup = groups.find((group) => group.label === 'CSS Commercial Series')
    expect(cssGroup?.models.map((model) => model.model)).toEqual(['CSS8004', 'CSS8008', 'CSS8018'])
  })

  it('groups pendant models under Control 60 Series Pendant Speakers', () => {
    const groups = groupModels(getProducts('pendant'))
    expect(groups.map((group) => [group.label, group.models.length])).toEqual([
      ['Control 60 Series Pendant Speakers', 6],
    ])
  })
})
