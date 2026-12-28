import type { CalculationResults, LoudspeakerCategory, UseCase } from '../types'

/** Says plainly that nothing here suits the design, and where to go next. */
export function NoFit({ results, category, useCase }: { results: CalculationResults; category: LoudspeakerCategory; useCase: UseCase }) {
  return (
    <div className="note" role="status">
      <p><strong>{results.fitsDirectOnly
        ? `No ${category} speaker in this tool can deliver ${useCase.name.toLowerCase()} at ${results.targetSplDb} dB in this room using its built-in volume settings (transformer taps).`
        : `No ${category} speaker in this tool is right for ${useCase.name.toLowerCase()} at ${results.targetSplDb} dB in this room.`}</strong></p>
      {results.fitsDirectOnly && <p>Some can if they connect directly to the amplifier. That needs an audio designer’s help, and the model list in Expert shows which ones.</p>}
      <p>JBL makes other styles of speaker that may suit this room better. Explore them at <a href="https://jblpro.com" target="_blank" rel="noreferrer">JBLPro.com</a>, or <a href="https://jblpro.com/en/where_to_find/sales_team_search" target="_blank" rel="noreferrer">contact the JBL sales team</a> for advice.</p>
    </div>
  )
}
