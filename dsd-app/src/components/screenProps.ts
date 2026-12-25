import type { CalculationResults, DesignConfiguration } from '../types'

export interface ScreenProps {
  config: DesignConfiguration
  results: CalculationResults
  update: (patch: Partial<DesignConfiguration>) => void
  updateRequirements: (patch: Partial<DesignConfiguration>) => void
}
