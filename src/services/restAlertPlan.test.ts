import { describe, expect, it } from 'vitest'
import { idleTimer, pauseTimer, startTimer } from './restTimer'
import { planRestAlerts } from './restAlertPlan'

describe('planRestAlerts', () => {
  it('plans the finish and a 3-2-1 countdown for a running rest', () => {
    expect(planRestAlerts(startTimer(90_000, 0), 10_000, true)).toEqual({
      finishInMs: 80_000,
      countdownInMs: [77_000, 78_000, 79_000],
    })
  })

  it('skips the countdown when turned off', () => {
    expect(planRestAlerts(startTimer(90_000, 0), 0, false)?.countdownInMs).toEqual([])
  })

  it('only keeps countdown ticks that are still ahead', () => {
    expect(planRestAlerts(startTimer(60_000, 0), 58_500, true)?.countdownInMs).toEqual([500])
  })

  it('gives very short rests no countdown', () => {
    expect(planRestAlerts(startTimer(5_000, 0), 0, true)?.countdownInMs).toEqual([])
  })

  it('plans nothing for idle, paused or finished timers', () => {
    expect(planRestAlerts(idleTimer(60_000), 0, true)).toBeNull()
    expect(planRestAlerts(pauseTimer(startTimer(60_000, 0), 1_000), 2_000, true)).toBeNull()
    expect(planRestAlerts(startTimer(60_000, 0), 60_000, true)).toBeNull()
  })
})
