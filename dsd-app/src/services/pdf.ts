import { jsPDF } from 'jspdf'
import type { CalculationResults, DesignConfiguration, Loudspeaker, UseCase } from '../types'
import { describeWalls, formatConnectionDisplay, formatDistance, formatRounded } from '../utils/units'
import { getBassLimitHz, getConnectionOption, getDensity, isCustomPreset } from './calculations'
import { densityNames } from './layout'
import { describeRows, placeMeasurements } from './measurements'
import { describeAmplifier, directAmplifierNote } from './power'

/** Converts Unicode symbols unsupported by jsPDF's built-in Helvetica font into clean ASCII equivalents. */
const toPdfAscii = (text: string) => text
  .replace(/×/g, 'x')
  .replace(/−/g, '-')
  .replace(/Ω/g, 'ohms')
  .replace(/±/g, '+/-')
  .replace(/–/g, '-')

export function exportPdf(
  config: DesignConfiguration,
  results: CalculationResults,
  product: Loudspeaker,
  useCase: UseCase,
  mode: 'guided' | 'expert' = 'expert',
) {
  const isGuided = mode === 'guided'
  const distance = (meters: number) => formatDistance(meters, config.units)
  const pdf = new jsPDF({ unit: 'pt', format: 'letter', orientation: 'portrait' })
  const pageWidth = 612
  const margin = 36
  let y = 42

  pdf.setFillColor(31, 31, 31)
  pdf.rect(0, 0, pageWidth, 58, 'F')
  pdf.setTextColor(255, 255, 255)
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(16)
  pdf.text('JBL PROFESSIONAL', margin, 28)
  pdf.setFontSize(11)
  pdf.text('Distributed System Design', margin, 46)

  pdf.setTextColor(31, 31, 31)
  y = 82
  pdf.setFontSize(12)
  pdf.text(`Project: ${config.project.name || 'Untitled Project'}`, margin, y)
  pdf.text(`Date: ${config.project.date}`, pageWidth - margin - 120, y)
  y += 24

  pdf.setFillColor(246, 246, 246)
  pdf.roundedRect(margin, y, pageWidth - margin * 2, 84, 4, 4, 'F')
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(10)
  pdf.text(isGuided ? 'ROOM & USE' : 'ROOM & APPLICATION', margin + 12, y + 18)
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(9)
  pdf.text(`Dimensions: ${distance(config.room.lengthMeters)} x ${distance(config.room.widthMeters)}`, margin + 12, y + 38)
  const heightLabel = config.category === 'ceiling'
    ? 'Ceiling height'
    : isGuided ? 'Speaker height' : 'Suspension height'
  pdf.text(`${heightLabel}: ${distance(config.category === 'ceiling' ? config.room.ceilingHeightMeters : config.room.pendantHeightMeters)}`, margin + 12, y + 56)
  const customActive = isCustomPreset(config)
  const bassLimitHz = getBassLimitHz(config)
  const useLine = isGuided
    ? customActive
      ? `Use: Custom settings (${results.targetSplDb} dB SPL)`
      : `Use: ${useCase.plainName} (${useCase.loudnessCue}, ${useCase.coverageCue.toLowerCase()})`
    : customActive
      ? `Application: Custom (${results.targetSplDb} dB SPL${bassLimitHz !== null ? `, LF <= ${bassLimitHz} Hz` : ''})`
      : `Application: ${useCase.name} (${results.targetSplDb} dB SPL target)`
  pdf.text(useLine, margin + 12, y + 74)
  y += 104

  const option = getConnectionOption(product, config.connectionOption)
  pdf.setFont('helvetica', 'bold')
  pdf.text(isGuided ? 'YOUR SYSTEM' : 'CONFIGURATION', margin, y)
  y += 18
  pdf.setFont('helvetica', 'normal')
  pdf.text(`Model: ${product.model}${config.manualModelOverride ? (isGuided ? ' (selected manually)' : ' (manual override)') : ''}`, margin, y)
  y += 16
  pdf.text(`${isGuided ? 'Installer setting' : 'Tap / Low-Z'}: ${toPdfAscii(formatConnectionDisplay(option, mode))}${config.manualConnectionOverride ? (isGuided ? ' (selected manually)' : ' (manual override)') : ''}`, margin, y)
  y += 16
  pdf.text(`${isGuided ? 'Speakers' : 'Qty'}: ${results.quantity}`, margin, y)
  pdf.text(toPdfAscii(`${isGuided ? 'Layout' : 'Grid'}: ${config.arrangement}, ${densityNames[getDensity(config)].toLowerCase()}`), margin + 270, y)
  y += 16
  pdf.text(
    isGuided
      ? `Seating: ${config.peopleAlongWalls ? 'along the walls too' : 'mostly in the middle'}`
      : `Coverage priority: ${config.peopleAlongWalls ? 'wall-to-wall' : 'center of room'}`,
    margin,
    y,
  )

  // Installation measurements, beside a plan that carries the same labels where they fit
  y += 30
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(10)
  pdf.text(isGuided ? 'SPEAKER PLACEMENT MEASUREMENTS' : 'INSTALLATION MEASUREMENTS', margin, y)
  pdf.setFontSize(9)
  describeRows(results, config, mode).forEach(([label, value], index) => {
    const lineY = y + 20 + index * 17
    pdf.setFont('helvetica', 'normal')
    pdf.text(toPdfAscii(label), margin, lineY)
    pdf.setFont('helvetica', 'bold')
    pdf.text(toPdfAscii(value), margin + 195, lineY, { align: 'right' })
  })

  // The plan is laid out in the same units as the one on screen, then reduced to fit the page.
  const reduction = 0.6
  const planWidth = 500
  const planHeight = 400
  const scale = Math.min(planWidth / config.room.widthMeters, planHeight / config.room.lengthMeters)
  const roomWidth = config.room.widthMeters * scale * reduction
  const roomHeight = config.room.lengthMeters * scale * reduction
  const roomX = pageWidth - margin - (planWidth * reduction + roomWidth) / 2
  const roomY = y + 22
  const pageX = (x: number) => roomX + x * reduction
  const pageY = (planY: number) => roomY + planY * reduction
  /** Centers text on a point. Turned text reads bottom to top. */
  const centeredText = (text: string, x: number, textY: number, turned: boolean) => {
    const half = pdf.getTextWidth(text) / 2
    const drop = pdf.getFontSize() * 0.35
    if (turned) pdf.text(text, x + drop, textY + half, { angle: 90 })
    else pdf.text(text, x - half, textY + drop)
  }

  pdf.setDrawColor(70, 70, 70)
  pdf.setLineWidth(1)
  pdf.rect(roomX, roomY, roomWidth, roomHeight)
  pdf.setFillColor(255, 128, 0)
  for (const position of results.positions) {
    pdf.circle(pageX(position.x * scale), pageY(position.y * scale), 3.5, 'F')
  }
  pdf.setDrawColor(85, 85, 85)
  pdf.setLineWidth(0.5)
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(8)
  const { measurements, extension } = placeMeasurements(results, scale, config.units)
  if (extension) {
    pdf.setLineDashPattern([2, 2], 0)
    pdf.line(pageX(extension.x1), pageY(extension.y1), pageX(extension.x2), pageY(extension.y2))
    pdf.setLineDashPattern([], 0)
  }
  for (const { text, x1, y1, x2, y2, label } of measurements) {
    const tickX = y1 === y2 ? 0 : 4
    const tickY = y1 === y2 ? 4 : 0
    pdf.line(pageX(x1), pageY(y1), pageX(x2), pageY(y2))
    pdf.line(pageX(x1 - tickX), pageY(y1 - tickY), pageX(x1 + tickX), pageY(y1 + tickY))
    pdf.line(pageX(x2 - tickX), pageY(y2 - tickY), pageX(x2 + tickX), pageY(y2 + tickY))
    if (label) centeredText(text, pageX(label.x), pageY(label.y), label.turned)
  }
  pdf.setTextColor(90, 90, 90)
  pdf.setFontSize(9)
  centeredText(distance(config.room.widthMeters), roomX + roomWidth / 2, roomY - 18, false)
  centeredText(distance(config.room.lengthMeters), roomX - 18, roomY + roomHeight / 2, true)

  y = roomY + planHeight * reduction + 28
  pdf.setTextColor(31, 31, 31)
  pdf.setFontSize(10)
  pdf.setFont('helvetica', 'bold')
  pdf.text(isGuided ? 'INSTALLER SUMMARY & POWER' : 'ACOUSTIC RESULTS & POWER', margin, y)
  y += 18
  pdf.setFont('helvetica', 'normal')
  const amplifier = describeAmplifier(results, option, mode)
  if (isGuided) {
    pdf.text(`Near the walls (estimate): ${toPdfAscii(describeWalls(results.wallDropDb, 'guided'))}`, margin, y)
    y += 16
    pdf.text(`Share with your installer: ${results.quantity} x ${product.model}, ${option.kind === 'transformer' ? `set to ${option.label}` : option.label}`, margin, y)
    y += 16
    if (results.transformerLoadWatts !== null) {
      pdf.text(`Total power load: ${results.quantity} x ${option.watts} W = ${results.transformerLoadWatts} W`, margin, y)
      y += 16
    }
    pdf.text(toPdfAscii(`${amplifier.label}: ${amplifier.value}`), margin, y)
    if (option.kind === 'direct') {
      y += 14
      pdf.setFontSize(9)
      pdf.text(directAmplifierNote(product, 'guided'), margin, y)
    }
  } else {
    pdf.text(`Target SPL: ${results.targetSplDb} dB SPL`, margin, y)
    pdf.text(`Predicted SPL: ${results.estimatedSplDb} dB SPL`, margin + 150, y)
    pdf.text(`${results.meetsTarget ? 'Headroom' : 'Shortfall'}: ${results.differenceDb >= 0 ? '+' : ''}${results.differenceDb} dB`, margin + 315, y)
    y += 16
    pdf.text(`Perimeter roll-off (est.): ${toPdfAscii(describeWalls(results.wallDropDb, 'expert'))}`, margin, y)
    pdf.text(`-6 dB radius: ${formatRounded(results.coverageRadiusMeters, config.units)}`, margin + 315, y)
    y += 16
    pdf.text(toPdfAscii(`SPL variance: ${results.levelVariationDb.toFixed(1)} dB (+/-${(results.levelVariationDb / 2).toFixed(1)} dB)`), margin, y)
    y += 16
    pdf.text(`Total 70V/100V load: ${results.transformerLoadWatts === null
      ? 'N/A (Low-Z)'
      : `${results.quantity} x ${config.connectionOption} = ${results.transformerLoadWatts} W`}`, margin, y)
    y += 16
    pdf.text(toPdfAscii(`${amplifier.label}: ${amplifier.value}`), margin, y)
    if (option.kind === 'direct') {
      y += 14
      pdf.setFontSize(9)
      pdf.text(directAmplifierNote(product, 'expert'), margin, y)
    }
  }

  pdf.setFillColor(255, 245, 229)
  pdf.roundedRect(margin, 744, pageWidth - margin * 2, 42, 4, 4, 'F')
  pdf.setTextColor(145, 70, 0)
  pdf.setFontSize(8)
  pdf.text(
    isGuided
      ? 'Estimates based on JBL speaker design formulas (pending final JBL engineering review). Volume near the walls is an estimate.'
      : 'Calculated with JBL DSD 3.9 formulas and corrected transducer data. Pending JBL engineering validation. Perimeter roll-off is estimated.',
    margin + 10,
    766,
  )

  pdf.save(`${(config.project.name || 'DSD-Design').replace(/[^a-z0-9-_]+/gi, '-')}.pdf`)
}
