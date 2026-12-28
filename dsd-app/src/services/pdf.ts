import { jsPDF } from 'jspdf'
import type { CalculationResults, DesignConfiguration, Loudspeaker, UseCase } from '../types'
import { describeWalls, formatDistance, formatRounded } from '../utils/units'
import { getConnectionOption, getDensity } from './calculations'
import { densityNames } from './layout'
import { describeRows, placeMeasurements } from './measurements'
import { describeAmplifier, directAmplifierNote } from './power'

export function exportPdf(
  config: DesignConfiguration,
  results: CalculationResults,
  product: Loudspeaker,
  useCase: UseCase,
) {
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
  pdf.text('ROOM & APPLICATION', margin + 12, y + 18)
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(9)
  pdf.text(`Dimensions: ${distance(config.room.lengthMeters)} x ${distance(config.room.widthMeters)}`, margin + 12, y + 38)
  pdf.text(`Mounting height: ${distance(config.category === 'ceiling' ? config.room.ceilingHeightMeters : config.room.pendantHeightMeters)}`, margin + 12, y + 56)
  pdf.text(`Use case: ${useCase.name} (${results.targetSplDb} dB ${config.customTargetDb === null ? 'target' : 'custom target'})`, margin + 12, y + 74)
  y += 104

  pdf.setFont('helvetica', 'bold')
  pdf.text('CONFIGURATION', margin, y)
  y += 18
  pdf.setFont('helvetica', 'normal')
  pdf.text(`Model: ${product.model}${config.manualModelOverride ? ' (manual override)' : ''}`, margin, y)
  y += 16
  pdf.text(`Tap / impedance: ${config.connectionOption}${config.manualConnectionOverride ? ' (manual override)' : ''}`, margin, y)
  y += 16
  pdf.text(`Quantity: ${results.quantity}`, margin, y)
  pdf.text(`Layout: ${config.arrangement}, ${densityNames[getDensity(config)].toLowerCase().replace('×', 'x')}`, margin + 270, y)
  y += 16
  pdf.text(`Placement: ${config.peopleAlongWalls ? 'adjusted for people along the walls' : 'standard'}`, margin, y)

  // Installation measurements, beside a plan that carries the same labels where they fit
  y += 30
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(10)
  pdf.text('INSTALLATION MEASUREMENTS', margin, y)
  pdf.setFontSize(9)
  describeRows(results, config).forEach(([label, value], index) => {
    const lineY = y + 20 + index * 17
    pdf.setFont('helvetica', 'normal')
    pdf.text(label, margin, lineY)
    pdf.setFont('helvetica', 'bold')
    pdf.text(value.replace('×', 'x'), margin + 190, lineY, { align: 'right' })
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
  pdf.text('ACOUSTIC RESULTS & POWER (NOT YET VALIDATED)', margin, y)
  y += 18
  pdf.setFont('helvetica', 'normal')
  pdf.text(`Target SPL: ${results.targetSplDb} dB`, margin, y)
  pdf.text(`Estimated SPL: ${results.estimatedSplDb} dB`, margin + 150, y)
  pdf.text(`Difference: ${results.differenceDb >= 0 ? '+' : ''}${results.differenceDb} dB`, margin + 300, y)
  y += 16
  pdf.text(`At the walls (estimate): ${describeWalls(results.wallDropDb)}`, margin, y)
  pdf.text(`Coverage radius: ${formatRounded(results.coverageRadiusMeters, config.units)}`, margin + 300, y)
  y += 16
  pdf.text(`Level variation: ${results.levelVariationDb.toFixed(1)} dB`, margin, y)
  y += 16
  pdf.text(`Total transformer load: ${results.transformerLoadWatts === null
    ? 'Not applicable (direct input)'
    : `${results.quantity} x ${config.connectionOption} = ${results.transformerLoadWatts} W`}`, margin, y)
  y += 16
  const option = getConnectionOption(product, config.connectionOption)
  const amplifier = describeAmplifier(results, option)
  pdf.text(`${amplifier.label}: ${amplifier.value.replace('×', 'x')}`, margin, y)
  if (option.kind === 'direct') {
    y += 14
    pdf.setFontSize(9)
    pdf.text(directAmplifierNote(product), margin, y)
  }

  pdf.setFillColor(255, 245, 229)
  pdf.roundedRect(margin, 744, pageWidth - margin * 2, 42, 4, 4, 'F')
  pdf.setTextColor(145, 70, 0)
  pdf.setFontSize(8)
  pdf.text('Uses JBL DSD 3.9 formulas and corrected speaker data. Not yet validated by JBL engineering. Levels at the walls are estimates.', margin + 10, 766)

  pdf.save(`${(config.project.name || 'DSD-Design').replace(/[^a-z0-9-_]+/gi, '-')}.pdf`)
}
