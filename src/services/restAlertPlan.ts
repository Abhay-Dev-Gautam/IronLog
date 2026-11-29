import type { RestTimer } from './restTimer'

/**
 * When to make noise for a rest timer, as offsets from `now` in ms. Pure, so
 * the timing rules are testable without audio or a browser.
 */
export interface RestAlertPlan {
  /** When the rest ends. */
  finishInMs: number
  /** The "3, 2, 1" ticks still ahead. */
  countdownInMs: number[]
}

/** Rests shorter than this get no countdown: it would start almost immediately. */
const MIN_COUNTDOWN_REST_MS = 8_000
const COUNTDOWN_SECONDS = [3, 2, 1]

export function planRestAlerts(timer: RestTimer, now: number, countdown: boolean): RestAlertPlan | null {
  if (timer.status !== 'running') return null
  const finishInMs = timer.endsAt - now
  if (finishInMs <= 0) return null // Already over: never ring for a rest that ended while we weren't looking.
  const countdownInMs =
    countdown && timer.durationMs >= MIN_COUNTDOWN_REST_MS
      ? COUNTDOWN_SECONDS.map((seconds) => finishInMs - seconds * 1000).filter((offset) => offset > 0)
      : []
  return { finishInMs, countdownInMs }
}

/** A finish noticed this late (app frozen in the background) is too stale to ring for. */
export const LATE_ALERT_LIMIT_MS = 30_000
