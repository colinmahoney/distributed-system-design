import type { CalculationResults, Loudspeaker, LoudspeakerConnectionOption } from '../types'

/** What to know before buying an amplifier for a direct connection. */
export function directAmplifierNote(product: Loudspeaker, mode: 'guided' | 'expert' = 'guided'): string {
  const isRatingUncertain = product.toConfirm.some((item) => item.startsWith('Low-impedance power'))
  if (mode === 'expert') {
    return `Verify series/parallel wiring and total channel impedance load.${isRatingUncertain ? ' Rated power is still to be confirmed.' : ''}`
  }
  return `Ask an audio designer how to split the speakers across amplifier channels.${isRatingUncertain ? ' The rated power used here is still to be confirmed.' : ''}`
}

/** The amplifier's label and size. The working is shown for direct connections, because no transformer load appears beside it. */
export function describeAmplifier(
  results: CalculationResults,
  option: LoudspeakerConnectionOption,
  mode: 'guided' | 'expert' = 'expert',
): { label: string; value: string } {
  if (mode === 'guided') {
    return option.kind === 'direct'
      ? { label: 'Recommended amplifier power', value: `${results.amplifierWatts} W total (${results.quantity} × ${option.calculationWatts} W plus 20%)` }
      : { label: 'Recommended amplifier power', value: `${results.amplifierWatts} W` }
  }
  return option.kind === 'direct'
    ? { label: 'Min. amp power (rated + 20% headroom)', value: `${results.quantity} × ${option.calculationWatts} W + 20% = ${results.amplifierWatts} W total` }
    : { label: 'Min. amp power (+20% headroom)', value: `${results.amplifierWatts} W` }
}
