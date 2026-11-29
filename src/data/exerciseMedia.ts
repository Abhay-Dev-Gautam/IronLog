import type { ExerciseId } from '../types/domain'
import { EXERCISES_BY_ID } from './exercises'
import type { ExerciseLibrary } from '../services/plan'
import { EXERCISE_ART, type ExerciseArt } from './exerciseArt'

/**
 * Exercise illustrations. Exercises reference a drawing by id, and several
 * exercises can share one (a rope pushdown and a bar pushdown are the same
 * movement). The drawings are animated figures defined in data/exerciseArt:
 * drawn for IronLog, nothing downloaded or copied from the web.
 */

export interface ExerciseMedia {
  id: string
  /** What the drawing shows, used as alt text. */
  description: string
  art: ExerciseArt
}

export const EXERCISE_MEDIA: Record<string, ExerciseMedia> = Object.fromEntries(
  Object.entries(EXERCISE_ART).map(([id, art]) => [id, { id, description: art.description, art }]),
)

/** The illustration for an exercise, or `null` when it has none or references a missing one. */
export function getExerciseMedia(exerciseId: ExerciseId, library: ExerciseLibrary = EXERCISES_BY_ID): ExerciseMedia | null {
  const mediaId = library.get(exerciseId)?.media
  if (!mediaId) return null
  return EXERCISE_MEDIA[mediaId] ?? null
}
