import { getExerciseMedia } from '../data/exerciseMedia'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import type { ExerciseId } from '../types/domain'
import { ExerciseFigure } from './ExerciseFigure'
import styles from './ExerciseImage.module.css'
import { Icon } from './Icon'

interface ExerciseImageProps {
  exerciseId: ExerciseId
  /** `hero` for the exercise screen, `card` for the active workout card, `thumb` for list rows. */
  variant?: 'hero' | 'card' | 'thumb'
  className?: string
}

/**
 * An exercise illustration, or a neutral placeholder. Workout cards and the
 * exercise screen show the movement looping; list thumbnails stay still so a
 * long list doesn't fidget, and so does everything when the phone asks for
 * reduced motion.
 */
export function ExerciseImage({ exerciseId, variant = 'thumb', className }: ExerciseImageProps) {
  const media = getExerciseMedia(exerciseId)
  const reducedMotion = usePrefersReducedMotion()

  return (
    <div className={`${styles.frame} ${styles[variant]} ${className ?? ''}`}>
      {media ? (
        <ExerciseFigure
          art={media.art}
          animate={variant !== 'thumb' && !reducedMotion}
          // The name sits next to cards and thumbnails, so only the large view needs a description.
          label={variant === 'hero' ? `Illustration: ${media.description}` : undefined}
        />
      ) : (
        <Icon name="dumbbell" size={variant === 'hero' ? 40 : variant === 'card' ? 28 : 22} className={styles.fallback} />
      )}
    </div>
  )
}
