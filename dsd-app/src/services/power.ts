import type { CalculationResults, Loudspeaker, LoudspeakerConnectionOption } from '../types'

/** What to know before buying an amplifier for a direct connection. */
export function directAmplifierNote(product: Loudspeaker): string {
  const isRatingUncertain = product.toConfirm.some((item) => item.startsWith('Low-impedance power'))
  return `Ask an audio designer how to split the speakers across amplifier channels.${isRatingUncertain ? ' The rated power used here is still to be confirmed.' : ''}`
}

/** The amplifier's label and size. The working is shown for direct connections, because no transformer load appears beside it. */
export function describeAmplifier(results: CalculationResults, option: LoudspeakerConnectionOption): { label: string; value: string } {
  return option.kind === 'direct'
    ? { label: 'Amplifier (rated power plus 20%)', value: `${results.quantity} × ${option.calculationWatts} W + 20% = ${results.amplifierWatts} W in total` }
    : { label: 'Amplifier (load plus 20%)', value: `${results.amplifierWatts} W` }
}
