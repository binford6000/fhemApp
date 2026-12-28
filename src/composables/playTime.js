// Helpers for running times (element progress).

// '0:01:30', '01:30', '90' or 90 -> seconds, null if the value is no time
export function parseDuration(value) {
    const str = String(value ?? '').trim()

    if(/^\d+(\.\d+)?$/.test(str)) return parseFloat(str)
    if(!/^\d+(:\d{1,2}){1,2}(\.\d+)?$/.test(str)) return null

    return str.split(':').reduce((sum, part) => sum * 60 + parseFloat(part), 0)
}

// unix timestamp in seconds or milliseconds or 'YYYY-MM-DD HH:MM:SS' -> milliseconds, null if invalid
export function parseTimestamp(value) {
    const str = String(value ?? '').trim()

    if(/^\d{13}$/.test(str)) return Number(str)
    if(/^\d{10}(\.\d+)?$/.test(str)) return Number(str) * 1000
    if(!/^\d{4}-\d{2}-\d{2}[ T_]\d{2}:\d{2}/.test(str)) return null

    const ms = new Date(str.replace(/[ _]/, 'T')).getTime()

    return isNaN(ms) ? null : ms
}

// seconds -> 'MM:SS' or 'H:MM:SS'
export function formatDuration(seconds) {
    const sec = Math.max(0, Math.floor(seconds)),
        pad = (num) => String(num).padStart(2, '0'),
        h = Math.floor(sec / 3600),
        m = Math.floor(sec / 60) % 60

    return (h > 0 ? h + ':' : '') + pad(m) + ':' + pad(sec % 60)
}

// Tracks the elapsed time between two updates from FHEM.
// All times (now, updated) are in milliseconds, positions in seconds.
export function createPlayTime() {
    let pos = null,
        at = 0,
        lastPosition,
        lastUpdated,
        lastRunning = null

    function elapsed(now, duration) {
        if(pos === null) return null

        const res = pos + (lastRunning ? Math.max(0, now - at) / 1000 : 0)

        return duration ? Math.min(res, duration) : res
    }

    // position: position at the time of the last update, updated: time of this update (null = now)
    function update({ position, updated, running, duration, now }) {
        const isNew = position !== lastPosition || updated !== lastUpdated

        if(isNew) {
            pos = position
            at = updated ?? now
        } else if(running !== lastRunning) {
            // paused or resumed without a new position: go on from the time shown before
            pos = elapsed(now, duration)
            at = now
        }

        lastPosition = position
        lastUpdated = updated
        lastRunning = running
    }

    return { update, elapsed }
}
