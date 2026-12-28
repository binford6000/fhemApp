import { describe, it, expect } from 'vitest'
import { parseDuration, parseTimestamp, formatDuration, createPlayTime } from '../playTime'

describe('parseDuration', () => {
    it('converts times to seconds', () => {
        expect(parseDuration('0:01:30')).toBe(90)
        expect(parseDuration('01:30')).toBe(90)
        expect(parseDuration('1:00:05')).toBe(3605)
        expect(parseDuration('90')).toBe(90)
        expect(parseDuration(0)).toBe(0)
    })

    it('returns null for other values', () => {
        for(const val of ['', null, undefined, 'player-position', 'NOT_IMPLEMENTED', '1:2:3:4']) expect(parseDuration(val)).toBe(null)
    })
})

describe('parseTimestamp', () => {
    it('converts timestamps to milliseconds', () => {
        expect(parseTimestamp('1798472424060')).toBe(1798472424060)
        expect(parseTimestamp('1798472424')).toBe(1798472424000)
        expect(parseTimestamp('2026-12-28 16:40:24')).toBe(new Date(2026, 11, 28, 16, 40, 24).getTime())
        expect(parseTimestamp('')).toBe(null)
        expect(parseTimestamp('abc')).toBe(null)
    })
})

describe('formatDuration', () => {
    it('formats seconds', () => {
        expect(formatDuration(2.9)).toBe('00:02')
        expect(formatDuration(225)).toBe('03:45')
        expect(formatDuration(3605)).toBe('1:00:05')
        expect(formatDuration(-1)).toBe('00:00')
    })
})

describe('createPlayTime', () => {
    const T = 1798472424060

    it('runs on between two updates and stops at the duration', () => {
        const pt = createPlayTime()
        pt.update({ position: 60, updated: T, running: true, duration: 175, now: T + 5000 })
        expect(pt.elapsed(T + 5000, 175)).toBe(65)
        expect(pt.elapsed(T + 999000, 175)).toBe(175)
    })

    it('never runs backwards if the clocks differ', () => {
        const pt = createPlayTime()
        pt.update({ position: 60, updated: T, running: true, duration: 175, now: T - 3000 })
        expect(pt.elapsed(T - 3000, 175)).toBe(60)
    })

    it('keeps the time while paused and goes on afterwards', () => {
        const pt = createPlayTime()
        pt.update({ position: 60, updated: T, running: true, duration: 175, now: T })
        pt.update({ position: 60, updated: T, running: false, duration: 175, now: T + 10000 })
        expect(pt.elapsed(T + 50000, 175)).toBe(70)
        pt.update({ position: 60, updated: T, running: true, duration: 175, now: T + 60000 })
        expect(pt.elapsed(T + 62000, 175)).toBe(72)
    })

    it('a new position wins, e.g. next track', () => {
        const pt = createPlayTime()
        pt.update({ position: 170, updated: T, running: true, duration: 175, now: T })
        pt.update({ position: 0, updated: T + 5000, running: true, duration: 200, now: T + 5000 })
        expect(pt.elapsed(T + 7000, 200)).toBe(2)
    })

    it('works without a timestamp', () => {
        const pt = createPlayTime()
        pt.update({ position: 10, updated: null, running: true, duration: null, now: T })
        expect(pt.elapsed(T + 4000, null)).toBe(14)
    })

    it('returns null without a position', () => {
        const pt = createPlayTime()
        pt.update({ position: null, updated: T, running: true, duration: 175, now: T })
        expect(pt.elapsed(T + 1000, 175)).toBe(null)
    })
})
