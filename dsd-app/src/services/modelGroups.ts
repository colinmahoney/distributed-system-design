import type { Loudspeaker, LoudspeakerConnectionOption } from '../types'

/** A model suits a target when one of its connections lands from 0 to this many dB above it. */
export const SUITED_RANGE_DB = 8

export interface ModelGroup {
  label: string
  models: Loudspeaker[]
}

export function suitsTarget(
  model: Loudspeaker,
  targetSplDb: number,
  estimateSpl: (option: LoudspeakerConnectionOption) => number,
): boolean {
  return model.options.some((option) => {
    const spl = estimateSpl(option)
    return spl >= targetSplDb && spl <= targetSplDb + SUITED_RANGE_DB
  })
}

const modelNumber = (model: Loudspeaker) => Number(model.model.match(/\d+/)?.[0] ?? 0)

/** Identifies models whose numbers share the same tens, such as 412 and 418. */
export const modelFamily = (model: Loudspeaker) => String(Math.floor(modelNumber(model) / 10))

/** Groups models whose numbers share the same tens, such as Control 412 to 418. */
export function groupModels(models: Loudspeaker[]): ModelGroup[] {
  const byTens = new Map<string, Loudspeaker[]>()
  for (const model of models) {
    const family = modelFamily(model)
    byTens.set(family, [...byTens.get(family) ?? [], model])
  }
  return [...byTens].sort(([a], [b]) => Number(a) - Number(b)).map(([, members]) => {
    const numbers = members.map(modelNumber)
    const lowest = Math.min(...numbers)
    const highest = Math.max(...numbers)
    return { label: lowest === highest ? `Control ${lowest}` : `Control ${lowest}–${highest}`, models: members }
  })
}
