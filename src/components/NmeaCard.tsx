import React from 'react'
import type { NmeaState } from '@/lib/nmea'

const clock = (s: string | number) => new Date(s).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })

/** Shows whether the boat's NMEA network answered, and what it sent. */
export function NmeaCard({ state, onRefresh, onUseOld, filled }: {
  state: NmeaState
  onRefresh: () => void
  onUseOld?: () => void
  filled?: number
}) {
  if (state.phase === 'paused') return null
  const busy = state.phase === 'asking'
  let title = 'Reading the boat', detail = 'Asking the computer on board.'
  if (state.phase === 'idle') {
    title = 'Boat data not read'
    detail = 'Tap Read Data to fill what the boat network sends.'
  } else if (state.phase === 'live') {
    const n = filled ?? Object.keys(state.reading.fields).length
    title = `${n} reading${n === 1 ? '' : 's'} from the boat`
    detail = `Taken at ${clock(state.reading.at)}. Check them before saving.`
  } else if (state.phase === 'old') {
    title = 'The computer on board did not answer'
    detail = `Its last reading was at ${clock(state.reading.at)}. Use photos, type the readings, or try again.`
  } else if (state.phase === 'offline') {
    title = 'The computer on board is not connected'
    detail = 'Use photos or type the readings.'
  } else if (state.phase === 'silent') {
    title = 'No data on the boat network'
    detail = 'The computer on board is connected but receives nothing. Use photos or type the readings.'
  } else if (state.phase === 'error') {
    title = 'Boat data is not available'
    detail = 'Check the internet connection. Photos and typing still work.'
  }
  const dot = busy ? 'bg-amber-400 animate-pulse' : state.phase === 'live' ? 'bg-emerald-400' : 'bg-muted-foreground'
  return (
    <div role="status" className="rounded-xl border border-border bg-card px-4 py-3 flex items-start gap-3">
      <span aria-hidden className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${dot}`} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{title}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{detail}</p>
        {state.phase === 'old' && onUseOld && (
          <button type="button" onClick={onUseOld} className="mt-2 min-h-11 text-sm font-medium text-primary hover:underline">
            Fill with the {clock(state.reading.at)} reading
          </button>
        )}
      </div>
      {!busy && (
        <button type="button" onClick={onRefresh} className="min-h-11 shrink-0 px-2 text-sm font-medium text-primary hover:underline">
          {state.phase === 'live' ? 'Read again' : state.phase === 'idle' ? 'Read Data' : 'Try again'}
        </button>
      )}
    </div>
  )
}
