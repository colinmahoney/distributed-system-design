import type { UseCase } from '../types'

// Densities follow JBL's Ceiling Speaker Application Guide. The bass limits are placeholders to confirm.
export const useCases: UseCase[] = [
  { id: 'background', name: 'Background Music', plainName: 'Music under conversation', loudnessCue: 'Soft', examples: 'Cafés, lobbies, waiting rooms', tooQuiet: 'The music could get lost under conversation.', targetSplDb: 70, density: 'minimum', bassLimitHz: 100 },
  { id: 'speech', name: 'Speech', plainName: 'Talks and presentations', loudnessCue: 'Conversational', examples: 'Meeting rooms, classrooms', tooQuiet: 'People could miss words when the room is busy.', targetSplDb: 75, density: 'maximum', bassLimitHz: null },
  { id: 'paging', name: 'Paging', plainName: 'Announcements over a large area', loudnessCue: 'Clear', examples: 'Terminals, corridors, warehouses', tooQuiet: 'People could miss announcements when the area is busy.', targetSplDb: 75, density: 'edge', bassLimitHz: null },
  { id: 'foreground', name: 'Foreground Music', plainName: 'Music people come to hear', loudnessCue: 'Lively', examples: 'Bars, shops with a strong mood', tooQuiet: 'The music would fade into the background instead of setting the mood.', targetSplDb: 85, density: 'minimum', bassLimitHz: 70 },
  { id: 'high-energy', name: 'High-Energy Music', plainName: 'Loud, energetic music', loudnessCue: 'Loud', examples: 'Fitness studios, dance floors', tooQuiet: 'It would not feel energetic enough for a class or a dance floor.', targetSplDb: 95, density: 'minimum', bassLimitHz: 60 },
]
