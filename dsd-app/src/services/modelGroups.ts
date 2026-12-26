import type { Loudspeaker } from '../types'
import type { SplEstimator } from './calculations'

/** A model suits a target when one of its connections lands from 0 to this many dB above it. */
export const SUITED_RANGE_DB = 8

export interface ModelGroup {
  label: string
  models: Loudspeaker[]
}

export function suitsTarget(
  model: Loudspeaker,
  targetSplDb: number,
  estimateSpl: SplEstimator,
): boolean {
  return model.options.some((option) => {
    const spl = estimateSpl(model, option)
    return spl >= targetSplDb && spl <= targetSplDb + SUITED_RANGE_DB
  })
}

const modelNumber = (model: Loudspeaker) => Number(model.model.match(/\d+/)?.[0] ?? 0)

/** The range a model belongs to, such as Control or CSS. The 8100 range has only a number. */
const modelRange = (model: Loudspeaker) => model.model.match(/^[A-Za-z]+/)?.[0] ?? ''

/** Identifies models in one range whose numbers share the same tens, such as Control 412 and 418. */
export const modelFamily = (model: Loudspeaker) => `${modelRange(model)} ${Math.floor(modelNumber(model) / 10)}`

/** Groups models whose numbers share the same tens, such as Control 412 to 418. */
export function groupModels(models: Loudspeaker[]): ModelGroup[] {
  const byTens = new Map<string, Loudspeaker[]>()
  for (const model of models) {
    const family = modelFamily(model)
    byTens.set(family, [...byTens.get(family) ?? [], model])
  }
  const inOrder = [...byTens.values()].sort(([a], [b]) => modelNumber(a) - modelNumber(b))
  const [control, other] = [true, false].map((isControl) => inOrder.filter(([first]) => (modelRange(first) === 'Control') === isControl))
  return [...control, ...other].map((members) => {
    const numbers = members.map(modelNumber)
    const lowest = Math.min(...numbers)
    const highest = Math.max(...numbers)
    const range = modelRange(members[0])
    return { label: `${range} ${lowest === highest ? lowest : `${lowest}–${highest}`}`.trim(), models: members }
  })
}
