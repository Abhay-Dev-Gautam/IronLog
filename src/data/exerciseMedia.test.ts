import { describe, expect, it } from 'vitest'
import type { Exercise } from '../types/domain'
import { artViewBox, buildArt, EXERCISE_ART } from './exerciseArt'
import { EXERCISES, EXERCISES_BY_ID } from './exercises'
import { EXERCISE_MEDIA, getExerciseMedia } from './exerciseMedia'

describe('exercise media', () => {
  it('returns the illustration for an exercise that has one', () => {
    const media = getExerciseMedia('flat-chest-press-machine')
    expect(media?.id).toBe('press-machine')
    expect(media?.description).toMatch(/chest press/i)
  })

  it('returns nothing for an exercise without an illustration', () => {
    const noMedia: Exercise = { id: 'custom', name: 'Custom', muscles: ['chest'], tracking: 'weight-reps', supportsEstimated1RM: false }
    expect(getExerciseMedia('custom', new Map([[noMedia.id, noMedia]]))).toBeNull()
  })

  it('returns nothing for an illustration reference that does not exist', () => {
    const broken: Exercise = { ...(EXERCISES_BY_ID.get('lat-pulldown') as Exercise), media: 'not-a-drawing' }
    expect(getExerciseMedia(broken.id, new Map([[broken.id, broken]]))).toBeNull()
  })

  it('returns nothing for an unknown exercise', () => {
    expect(getExerciseMedia('does-not-exist')).toBeNull()
  })

  it('gives every exercise in the library an illustration that resolves', () => {
    const missing = EXERCISES.filter((exercise) => getExerciseMedia(exercise.id) === null).map((exercise) => exercise.id)
    expect(missing).toEqual([])
  })

  it('has no unused illustrations', () => {
    const used = new Set(EXERCISES.map((exercise) => exercise.media))
    expect(Object.keys(EXERCISE_MEDIA).filter((id) => !used.has(id))).toEqual([])
  })

  it('shares one drawing between variants of the same movement', () => {
    expect(getExerciseMedia('triceps-pushdown')?.id).toBe(getExerciseMedia('rope-triceps-pushdown')?.id)
    expect(getExerciseMedia('lateral-raise')?.id).toBe(getExerciseMedia('cable-lateral-raise')?.id)
  })

  it('gives movements that look different their own drawing', () => {
    expect(getExerciseMedia('chest-supported-row')?.id).toBe('row-chest-supported')
    expect(getExerciseMedia('cable-row')?.id).toBe('row')
    expect(getExerciseMedia('hammer-curl')?.id).toBe('curl-hammer')
    expect(getExerciseMedia('reverse-pec-deck')?.id).not.toBe(getExerciseMedia('lateral-raise')?.id)
  })
})

describe('exercise art', () => {
  const finite = (data: string) => !/NaN|Infinity/.test(data)

  it.each(Object.entries(EXERCISE_ART))('%s draws inside the canvas in every frame', (_id, art) => {
    const problems: string[] = []
    for (const shape of buildArt(art, 24)) {
      if (shape.type === 'path') {
        for (const data of shape.frames) {
          const numbers = data.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? []
          if (!finite(data) || numbers.some((value) => value < -2)) problems.push(data)
        }
      } else {
        for (const [x, y] of shape.frames) {
          const r = shape.radius
          if (x - r < -1 || x + r > 121 || y - r < -1 || y + r > 91) problems.push(`circle at ${x},${y}`)
        }
      }
    }
    expect(problems).toEqual([])
  })

  it('loops seamlessly: the last frame matches the first', () => {
    for (const art of Object.values(EXERCISE_ART)) {
      for (const shape of buildArt(art, 24)) expect(shape.frames.at(-1)).toEqual(shape.frames[0])
    }
  })

  it('keeps limb lengths constant while moving', () => {
    const shapes = buildArt(EXERCISE_ART.curl!, 24)
    const arm = shapes.find((shape) => shape.type === 'path' && shape.tone === 'body' && shape.frames[0]?.split('L').length === 3)
    const lengths = ((arm?.frames ?? []) as string[]).map((data) => {
      const [, ex, ey, hx, hy] = data.match(/L(-?[\d.]+) (-?[\d.]+) L(-?[\d.]+) (-?[\d.]+)/) ?? []
      return Math.hypot(Number(hx) - Number(ex), Number(hy) - Number(ey))
    })
    expect(Math.max(...lengths) - Math.min(...lengths)).toBeLessThan(0.3)
  })

  it('draws a still pose when not animated', () => {
    for (const shape of buildArt(EXERCISE_ART.squat!, 1)) expect(shape.frames).toHaveLength(1)
  })
})

describe('artViewBox', () => {
  it('crops to the movement and keeps the floor in view', () => {
    const [x, y, width, height] = artViewBox(buildArt(EXERCISE_ART.curl!, 24)).split(' ').map(Number)
    expect(width).toBeLessThan(60)
    expect(x).toBeGreaterThan(20)
    expect((y ?? 0) + (height ?? 0)).toBeGreaterThanOrEqual(84)
  })
})
