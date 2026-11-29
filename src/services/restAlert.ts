import { LATE_ALERT_LIMIT_MS, planRestAlerts } from './restAlertPlan'
import { getRestTimerSnapshot, subscribeRestTimer } from './restTimerStore'
import { settingsStore } from './settingsStore'

/**
 * Makes the rest timer noticeable when it runs out: a ring, a vibration and,
 * if IronLog is in the background, a system notification.
 *
 * Sound is synthesised with Web Audio (no audio files to download) and
 * scheduled ahead on the audio clock, so it fires on time even when the
 * browser throttles timers on a hidden page. A plain timeout covers what the
 * audio clock can't: vibration, the notification, and a fallback ring.
 *
 * Platform limits worth knowing:
 * - Browsers only allow sound after a tap, so audio is unlocked on the first touch.
 * - iPhone browsers don't support vibration; there the ring does the job.
 * - A locked iPhone suspends web apps, so "Keep screen awake" matters there.
 */

const NOTIFICATION_TAG = 'ironlog-rest'
const FINISH_VIBRATION = [400, 160, 400, 160, 600]

type WebkitWindow = Window & { webkitAudioContext?: typeof AudioContext }

let context: AudioContext | null = null
let scheduledOutput: GainNode | null = null
let finishTimeout: number | null = null
let started = false

function getAudio(): AudioContext | null {
  if (context) return context
  const Ctor = window.AudioContext ?? (window as WebkitWindow).webkitAudioContext
  if (!Ctor) return null
  try {
    context = new Ctor()
  } catch {
    return null
  }
  return context
}

/** Must run inside a user gesture the first time: browsers block sound until then. */
export function unlockAudio(): void {
  const audio = getAudio()
  if (!audio || audio.state === 'running') return
  void audio.resume().catch(() => {})
  // iOS also wants a sound to start during the gesture; a single silent sample is enough.
  const source = audio.createBufferSource()
  source.buffer = audio.createBuffer(1, 1, 22_050)
  source.connect(audio.destination)
  source.start(0)
}

function tone(audio: AudioContext, output: AudioNode, at: number, frequency: number, length: number, volume: number) {
  const oscillator = audio.createOscillator()
  const gain = audio.createGain()
  oscillator.type = 'sine'
  oscillator.frequency.setValueAtTime(frequency, at)
  // Quick attack and decay: a clean "ding" instead of a click.
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(volume, at + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
  oscillator.connect(gain).connect(output)
  oscillator.start(at)
  oscillator.stop(at + length + 0.02)
}

/** Three rising double-chimes, about two seconds: clear in a noisy gym without being harsh. */
function scheduleRing(audio: AudioContext, output: AudioNode, at: number) {
  for (let repeat = 0; repeat < 3; repeat += 1) {
    const start = at + repeat * 0.62
    tone(audio, output, start, 880, 0.32, 0.55)
    tone(audio, output, start + 0.16, 1318.5, 0.42, 0.55)
  }
}

function scheduleTick(audio: AudioContext, output: AudioNode, at: number) {
  tone(audio, output, at, 660, 0.09, 0.35)
}

function newOutput(audio: AudioContext): GainNode {
  const output = audio.createGain()
  output.connect(audio.destination)
  return output
}

function vibrate(pattern: number | number[]): void {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    // Unsupported or blocked: vibration is a bonus.
  }
}

/** A short tap of haptic feedback, e.g. when a set is logged. Android only; a no-op elsewhere. */
export function haptic(): void {
  if (settingsStore.getSettings().alerts.vibrate) vibrate(18)
}

export function canVibrate(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'
}

export function canNotify(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator
}

/** Asks for notification permission; resolves to whether notifications can now be shown. */
export async function requestNotificationPermission(): Promise<boolean> {
  if (!canNotify()) return false
  if (Notification.permission === 'granted') return true
  if (Notification.permission === 'denied') return false
  try {
    return (await Notification.requestPermission()) === 'granted'
  } catch {
    return false
  }
}

async function showFinishNotification(label: string | null): Promise<void> {
  if (!canNotify() || Notification.permission !== 'granted') return
  try {
    const registration = await navigator.serviceWorker.ready
    await registration.showNotification('Rest over', {
      body: label ? `${label} done. Time for your next set.` : 'Time for your next set.',
      tag: NOTIFICATION_TAG,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      // Not in every TypeScript lib yet, but supported by Android Chrome.
      ...({ renotify: true, vibrate: FINISH_VIBRATION } as NotificationOptions),
    })
  } catch {
    // No service worker (e.g. dev server): the in-app alert still fired.
  }
}

async function closeNotifications(): Promise<void> {
  if (!canNotify()) return
  try {
    const registration = await navigator.serviceWorker.getRegistration()
    const open = (await registration?.getNotifications({ tag: NOTIFICATION_TAG })) ?? []
    open.forEach((notification) => notification.close())
  } catch {
    // Nothing to close.
  }
}

function cancelScheduled(): void {
  if (finishTimeout !== null) window.clearTimeout(finishTimeout)
  finishTimeout = null
  if (scheduledOutput) {
    // Disconnecting silences every tone scheduled on it.
    scheduledOutput.disconnect()
    scheduledOutput = null
  }
}

/** (Re)plans the alerts for the timer as it is right now. */
function schedule(): void {
  cancelScheduled()
  const { timer } = getRestTimerSnapshot()
  const { alerts } = settingsStore.getSettings()
  const plan = planRestAlerts(timer, Date.now(), alerts.countdown)
  if (!plan || timer.status !== 'running') return

  const endsAt = timer.endsAt
  const label = timer.label
  const audio = alerts.sound ? getAudio() : null
  let soundScheduled = false
  if (audio && audio.state === 'running') {
    const output = newOutput(audio)
    const base = audio.currentTime
    for (const offset of plan.countdownInMs) scheduleTick(audio, output, base + offset / 1000)
    scheduleRing(audio, output, base + plan.finishInMs / 1000)
    scheduledOutput = output
    soundScheduled = true
  }

  finishTimeout = window.setTimeout(() => {
    finishTimeout = null
    const late = Date.now() - endsAt
    if (late > LATE_ALERT_LIMIT_MS) return
    const current = settingsStore.getSettings().alerts
    if (current.vibrate) vibrate(FINISH_VIBRATION)
    // The pre-scheduled ring only played if the audio clock kept running.
    if (current.sound && !(soundScheduled && audio?.state === 'running')) playRing()
    if (current.notify && document.visibilityState === 'hidden') void showFinishNotification(label)
  }, plan.finishInMs)
}

function playRing(): void {
  const audio = getAudio()
  if (!audio) return
  const play = () => scheduleRing(audio, newOutput(audio), audio.currentTime + 0.05)
  if (audio.state === 'running') play()
  else void audio.resume().then(play, () => {})
}

/** Plays the finish alert now, from a button tap (also unlocks audio on iOS). */
export function testRestAlert(): void {
  unlockAudio()
  const { alerts } = settingsStore.getSettings()
  if (alerts.vibrate) vibrate(FINISH_VIBRATION)
  playRing()
}

/** Starts watching the rest timer. Call once at startup. */
export function startRestAlerts(): void {
  if (started || typeof window === 'undefined') return
  started = true

  // Unlock audio on the first interaction, and again whenever iOS has suspended it.
  const unlock = () => {
    const wasRunning = context?.state === 'running'
    unlockAudio()
    // If audio just became available while a rest is running, schedule its sound now.
    if (!wasRunning && getRestTimerSnapshot().timer.status === 'running') {
      void getAudio()?.resume().then(schedule, () => {})
    }
  }
  for (const type of ['pointerdown', 'touchend', 'keydown'] as const) {
    document.addEventListener(type, unlock, { capture: true, passive: true })
  }

  let lastTimer = getRestTimerSnapshot().timer
  subscribeRestTimer(() => {
    const { timer } = getRestTimerSnapshot()
    if (timer === lastTimer) return
    lastTimer = timer
    if (timer.status !== 'running') void closeNotifications()
    schedule()
  })

  let lastAlerts = settingsStore.getSettings().alerts
  settingsStore.subscribe(() => {
    const { alerts } = settingsStore.getSettings()
    if (alerts === lastAlerts) return
    lastAlerts = alerts
    schedule()
  })

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return
    void closeNotifications()
    // iOS may have interrupted audio while hidden: plan again on the live clock.
    // A rest that ended while hidden keeps its pending timeout, which fires as the page wakes.
    const { timer } = getRestTimerSnapshot()
    if (timer.status === 'running' && timer.endsAt > Date.now()) schedule()
  })

  schedule()
}
