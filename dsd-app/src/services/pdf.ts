import { jsPDF } from 'jspdf'
import type { CalculationResults, DesignConfiguration, Loudspeaker, UseCase } from '../types'
import { describeWalls, formatDistance, formatRounded, formatSpacing } from '../utils/units'
import { getDensity } from './calculations'
import { densityNames } from './layout'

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

  // Top-down room visualization
  y += 28
  const diagramX = margin + 155
  const diagramY = y
  const diagramWidth = 260
  const diagramHeight = 170
  const scale = Math.min(diagramWidth / config.room.widthMeters, diagramHeight / config.room.lengthMeters)
  const roomWidth = config.room.widthMeters * scale
  const roomHeight = config.room.lengthMeters * scale
  const offsetX = diagramX + (diagramWidth - roomWidth) / 2
  const offsetY = diagramY + (diagramHeight - roomHeight) / 2

  pdf.setDrawColor(70, 70, 70)
  pdf.setLineWidth(1)
  pdf.rect(offsetX, offsetY, roomWidth, roomHeight)
  pdf.setFillColor(255, 128, 0)
  for (const position of results.positions) {
    pdf.setFillColor(255, 128, 0)
    pdf.circle(offsetX + position.x * scale, offsetY + position.y * scale, 3.5, 'F')
  }
  pdf.setTextColor(90, 90, 90)
  pdf.setFontSize(8)
  pdf.text(distance(config.room.widthMeters), offsetX + roomWidth / 2, offsetY - 8, { align: 'center' })
  pdf.text(distance(config.room.lengthMeters), offsetX - 8, offsetY + roomHeight / 2, { align: 'right' })

  y = diagramY + diagramHeight + 24
  pdf.setTextColor(31, 31, 31)
  pdf.setFontSize(10)
  pdf.setFont('helvetica', 'bold')
  pdf.text('ACOUSTIC & INSTALLATION (NOT YET VALIDATED)', margin, y)
  y += 18
  pdf.setFont('helvetica', 'normal')
  pdf.text(`Target SPL: ${results.targetSplDb} dB`, margin, y)
  pdf.text(`Estimated SPL: ${results.estimatedSplDb} dB`, margin + 150, y)
  pdf.text(`Difference: ${results.differenceDb >= 0 ? '+' : ''}${results.differenceDb} dB`, margin + 300, y)
  y += 16
  pdf.text(`Spacing: ${formatSpacing(results.spacingX, results.spacingY, config.units).replace('×', 'x')}`, margin, y)
  pdf.text(`Coverage radius: ${formatRounded(results.coverageRadiusMeters, config.units)}`, margin + 300, y)
  y += 16
  pdf.text(`First speakers from the walls: ${formatRounded(results.positions[0].x, config.units)} x ${formatRounded(results.positions[0].y, config.units)}`, margin, y)
  y += 16
  pdf.text(`At the walls (estimate): ${describeWalls(results.wallDropDb)}`, margin, y)
  pdf.text(`Level variation: ${results.levelVariationDb.toFixed(1)} dB`, margin + 300, y)
  y += 16
  pdf.text(`Total transformer load: ${results.transformerLoadWatts === null
    ? 'Not applicable (direct input)'
    : `${results.quantity} x ${config.connectionOption} = ${results.transformerLoadWatts} W`}`, margin, y)
  if (results.amplifierWatts !== null) {
    y += 16
    pdf.text(`Amplifier (load plus 20%): ${results.amplifierWatts} W`, margin, y)
  }

  pdf.setFillColor(255, 245, 229)
  pdf.roundedRect(margin, 744, pageWidth - margin * 2, 42, 4, 4, 'F')
  pdf.setTextColor(145, 70, 0)
  pdf.setFontSize(8)
  pdf.text('Uses JBL DSD formulas and corrected speaker data. Not yet validated by JBL engineering. Levels at the walls are estimates.', margin + 10, 766)

  pdf.save(`${(config.project.name || 'DSD-Design').replace(/[^a-z0-9-_]+/gi, '-')}.pdf`)
}
