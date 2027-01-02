import type { Loudspeaker } from '../types'

export interface ModelGroup {
  label: string
  models: Loudspeaker[]
}

interface ProductFamily {
  id: string
  label: string
  matches: (model: Loudspeaker) => boolean
}

/**
 * JBL Pro marketing product families, ordered with current Control Contractor
 * ceiling lines (small-format -> medium-format -> large-format), then legacy
 * Control lines, then Commercial lines, plus Pendant speakers.
 */
const FAMILIES: ProductFamily[] = [
  { id: 'control-400-standard', label: 'Control 400 Standard Coverage Series', matches: (m) => /^Control 41[0-8](?!\d)/.test(m.model) },
  { id: 'control-400-enhanced', label: 'Control 400 Enhanced Coverage Series', matches: (m) => /^Control (?:42\d|419)(?!\d)/.test(m.model) },
  { id: 'control-400-premium', label: 'Control 400 Premium Coverage Series', matches: (m) => /^Control 44\d(?!\d)/.test(m.model) },
  { id: 'control-200', label: 'Control 200 Series Medium-Format', matches: (m) => /^Control 2\d\d(?!\d)/.test(m.model) },
  { id: 'control-300', label: 'Control 300 Series Large-Format', matches: (m) => /^Control 3\d\d(?!\d)/.test(m.model) },
  { id: 'control-10', label: 'Control 10 Series Small-Format', matches: (m) => /^Control 1\d(?!\d)/.test(m.model) },
  { id: 'control-20', label: 'Control 20 Series Small-Format', matches: (m) => /^Control 2\d(?!\d)/.test(m.model) },
  { id: 'control-40', label: 'Control 40 Series Constant-Directivity', matches: (m) => /^Control 4\d(?!\d)/.test(m.model) },
  { id: 'control-60', label: 'Control 60 Series Pendant Speakers', matches: (m) => /^Control 6\d(?!\d)/.test(m.model) },
  { id: 'lct', label: 'LCT Lay-In Ceiling-Tile Speakers', matches: (m) => /^LCT\b/.test(m.model) },
  { id: 'css', label: 'CSS Commercial Series', matches: (m) => /^CSS\d/.test(m.model) },
  { id: '8100', label: '8100 Series with Stylized Grille', matches: (m) => /^81\d\d\b/.test(m.model) },
]

const OTHER_FAMILY = { id: 'other', label: 'Other' }

const findFamily = (model: Loudspeaker) => FAMILIES.find((family) => family.matches(model)) ?? OTHER_FAMILY

/** Stable family identifier for a speaker model, used as a group key across filter changes. */
export const modelFamily = (model: Loudspeaker) => findFamily(model).id

/** Groups models by JBL Pro product family in catalog order, preserving model order within each group. */
export function groupModels(models: Loudspeaker[]): ModelGroup[] {
  const byId = new Map<string, ModelGroup>()
  for (const model of models) {
    const family = findFamily(model)
    const existing = byId.get(family.id)
    if (existing) existing.models.push(model)
    else byId.set(family.id, { label: family.label, models: [model] })
  }
  const orderedIds = [...FAMILIES.map((family) => family.id), OTHER_FAMILY.id]
  return orderedIds.map((id) => byId.get(id)).filter((group): group is ModelGroup => group !== undefined)
}
