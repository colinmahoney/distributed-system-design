import type { UseCase } from '../types'

export const useCases: UseCase[] = [
  { id: 'background', name: 'Background Music', plainName: 'Music under conversation', examples: 'Cafés, lobbies, waiting rooms', tooQuiet: 'The music could get lost under conversation.', targetSplDb: 70, demonstrated: true },
  { id: 'speech', name: 'Speech / Paging', plainName: 'Voices and announcements', examples: 'Meeting rooms, classrooms', tooQuiet: 'People could miss words when the room is busy.', targetSplDb: 75, demonstrated: true },
  { id: 'foreground', name: 'Foreground Music', plainName: 'Music people come to hear', examples: 'Bars, shops with a strong mood', tooQuiet: 'The music would fade into the background instead of setting the mood.', targetSplDb: 85, demonstrated: true },
  { id: 'high-energy', name: 'High-Energy Music', plainName: 'Loud, energetic music', examples: 'Fitness studios, dance floors', tooQuiet: 'It would not feel energetic enough for a class or a dance floor.', targetSplDb: 95, demonstrated: true },
]
