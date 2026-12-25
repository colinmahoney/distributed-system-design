import type { UseCase } from '../types'

export const useCases: UseCase[] = [
  { id: 'background', name: 'Background Music', targetSplDb: 70, demonstrated: true },
  { id: 'speech', name: 'Speech / Paging', targetSplDb: 75, demonstrated: true },
  { id: 'foreground', name: 'Foreground Music', targetSplDb: 85, demonstrated: true },
  { id: 'high-energy', name: 'High-Energy Music', targetSplDb: 95, demonstrated: true },
]
