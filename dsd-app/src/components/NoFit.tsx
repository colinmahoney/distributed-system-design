import type { CalculationResults, LoudspeakerCategory, UseCase } from '../types'

/** Says plainly that nothing here suits the design, and where to go next. */
export function NoFit({ results, category, useCase, mode, isCustom = false }: {
  results: CalculationResults
  category: LoudspeakerCategory
  useCase: UseCase
  mode: 'guided' | 'expert'
  isCustom?: boolean
}) {
  const guidedSubject = isCustom ? 'your custom settings' : useCase.plainName.toLowerCase()
  const expertSubject = isCustom ? 'custom criteria' : useCase.name.toLowerCase()
  const heading = mode === 'guided'
    ? results.fitsDirectOnly
      ? `No ${category === 'ceiling' ? 'in-ceiling' : 'hanging'} speaker in this tool can get loud enough for ${guidedSubject} in this room using standard volume settings.`
      : `No ${category === 'ceiling' ? 'in-ceiling' : 'hanging'} speaker in this tool is right for ${guidedSubject} in this room.`
    : results.fitsDirectOnly
      ? `No ${category} model in this tool meets ${results.targetSplDb} dB SPL for ${expertSubject} on a 70V/100V transformer tap.`
      : `No ${category} model in this tool meets ${results.targetSplDb} dB SPL for ${expertSubject} in this room.`
  const directNote = mode === 'guided'
    ? 'Some models can if wired directly to the amplifier, which requires an audio designer’s help (visible in Expert mode).'
    : 'One or more models reach target SPL via Low-Z direct input. Review the full model list to select a direct-impedance option and verify channel loading.'
  return (
    <div className="note" role="status">
      <p><strong>{heading}</strong></p>
      {results.fitsDirectOnly && <p>{directNote}</p>}
      <p>JBL makes other styles of speaker that may suit this room better. Explore them at <a href="https://jblpro.com" target="_blank" rel="noreferrer">JBLPro.com</a>, or <a href="https://jblpro.com/en/where_to_find/sales_team_search" target="_blank" rel="noreferrer">contact the JBL sales team</a> for advice.</p>
    </div>
  )
}
