import { useEffect } from 'react'

type WakeLockSentinelLike = { release(): Promise<void>; released: boolean }
type NavigatorWithWakeLock = Navigator & {
  wakeLock?: { request(type: 'screen'): Promise<WakeLockSentinelLike> }
}

/**
 * Keeps the screen on while `active`. The browser drops the lock whenever the
 * page is hidden, so it is requested again each time IronLog comes back.
 * Unsupported browsers simply ignore it.
 */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    const wakeLock = (navigator as NavigatorWithWakeLock).wakeLock
    if (!active || !wakeLock) return
    let sentinel: WakeLockSentinelLike | null = null
    let cancelled = false

    const acquire = async () => {
      if (document.visibilityState !== 'visible' || (sentinel && !sentinel.released)) return
      try {
        const next = await wakeLock.request('screen')
        if (cancelled) void next.release()
        else sentinel = next
      } catch {
        // Battery saver or no permission: the workout carries on normally.
      }
    }

    void acquire()
    document.addEventListener('visibilitychange', acquire)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', acquire)
      if (sentinel && !sentinel.released) void sentinel.release()
    }
  }, [active])
}
