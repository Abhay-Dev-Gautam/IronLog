import { memo, useMemo } from 'react'
import { artViewBox, buildArt, type ExerciseArt, type Tone } from '../data/exerciseArt'
import styles from './ExerciseImage.module.css'

const FRAMES = 24
const TONE_CLASS: Record<Tone, string | undefined> = {
  frame: styles.toneFrame,
  body: styles.toneBody,
  load: styles.toneLoad,
}
const DEFAULT_DURATION_MS = 2400

interface ExerciseFigureProps {
  art: ExerciseArt
  /** Loop the movement; otherwise show the turnaround pose. */
  animate: boolean
  /** Accessible description; omit when the figure is decorative. */
  label?: string
}

/**
 * Draws an exercise as an SVG stick figure. Animation is SVG's own
 * (<animate>), so it runs on the compositor without JavaScript timers.
 * Colours come from theme tokens, so it matches dark and light mode.
 */
export const ExerciseFigure = memo(function ExerciseFigure({ art, animate, label }: ExerciseFigureProps) {
  const shapes = useMemo(() => buildArt(art, animate ? FRAMES : 1), [art, animate])
  // Crop to the full movement (not just this pose) so the still and moving versions frame alike.
  const viewBox = useMemo(() => artViewBox(buildArt(art, FRAMES)), [art])
  const dur = `${art.durationMs ?? DEFAULT_DURATION_MS}ms`

  return (
    <svg
      className={styles.figure}
      viewBox={viewBox}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      {shapes.map((shape, index) => {
        const moving = animate && shape.frames.length > 1
        if (shape.type === 'path') {
          return (
            <path key={index} className={TONE_CLASS[shape.tone]} d={shape.frames[0]} strokeWidth={shape.width}>
              {moving && <animate attributeName="d" values={shape.frames.join(';')} dur={dur} repeatCount="indefinite" />}
            </path>
          )
        }
        const [cx, cy] = shape.frames[0] ?? [0, 0]
        return (
          <circle
            key={index}
            className={`${TONE_CLASS[shape.tone]} ${shape.filled ? styles.filled : ''}`}
            cx={cx}
            cy={cy}
            r={shape.radius}
            strokeWidth={shape.filled ? 0 : 3}
          >
            {moving && (
              <>
                <animate attributeName="cx" values={shape.frames.map((point) => point[0]).join(';')} dur={dur} repeatCount="indefinite" />
                <animate attributeName="cy" values={shape.frames.map((point) => point[1]).join(';')} dur={dur} repeatCount="indefinite" />
              </>
            )}
          </circle>
        )
      })}
    </svg>
  )
})
