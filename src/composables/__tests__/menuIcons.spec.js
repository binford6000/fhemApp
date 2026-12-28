import { describe, it, expect } from 'vitest'
import { splitItems, findItemIcon } from '../menuIcons'

describe('splitItems', () => {
    it('splits by the separators', () => {
        expect(splitItems('a,b')).toEqual(['a', 'b'])
        expect(splitItems('Rock, Pop|Jazz')).toEqual(['Rock, Pop', 'Jazz'])
        expect(splitItems('a\nb|c')).toEqual(['a', 'b|c'])
        expect(splitItems('Iconic Soundtracks')).toEqual(['Iconic Soundtracks'])
    })

    it('returns an empty list without a value', () => {
        expect(splitItems('')).toEqual([])
        expect(splitItems(null)).toEqual([])
        expect(splitItems(undefined)).toEqual([])
    })
})

describe('findItemIcon', () => {
    const spotify = { items: 'Eternal Light|Iconic Soundtracks', icon: 'mdi-spotify', color: '#1DB954' }
    const other = { items: 'Iconic Soundtracks|hr3', icon: 'mdi-radio', color: '' }

    it('finds the definition by the exact item value', () => {
        expect(findItemIcon('Iconic Soundtracks', [spotify])).toBe(spotify)
        expect(findItemIcon('Iconic', [spotify])).toBe(null)
        expect(findItemIcon('FFH Soundtrack', [spotify])).toBe(null)
    })

    it('the first matching definition wins', () => {
        expect(findItemIcon('Iconic Soundtracks', [spotify, other])).toBe(spotify)
        expect(findItemIcon('hr3', [spotify, other])).toBe(other)
    })

    it('ignores definitions without icon or items', () => {
        expect(findItemIcon('hr3', [{ items: 'hr3', icon: '' }])).toBe(null)
        expect(findItemIcon('hr3', [{ items: '', icon: 'mdi-radio' }])).toBe(null)
        expect(findItemIcon('', [spotify])).toBe(null)
        expect(findItemIcon('hr3', undefined)).toBe(null)
    })
})
