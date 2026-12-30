import { describe, expect, it } from 'vitest'
import { elapsedSeconds, formatTime, timeStats, timingSummary } from '@/lib/quiz/timing'
import { MIN_SAMPLE } from '@/lib/quiz/stats-types'

describe('Время IQ', () => {
	it('считает от старта с учётом перезагрузок и не уходит в минус', () => {
		expect(elapsedSeconds(1000, 605999)).toBe(604)
		expect(elapsedSeconds(5000, 1000)).toBe(0)
		expect(formatTime(0)).toBe('00:00')
		expect(formatTime(597)).toBe('09:57')
		expect(formatTime(3723)).toBe('1:02:03')
	})

	it('проверяет порог по числу подходящих замеров', () => {
		const sample = [...Array(MIN_SAMPLE - 1).fill(600), null, 0, -5, 6 * 3600, 0.1, NaN]
		expect(timeStats(sample)).toEqual({ count: MIN_SAMPLE - 1, meanSec: null })
		expect(timeStats([...sample, 630])).toEqual({ count: MIN_SAMPLE, meanSec: 601 })
	})

	it('показывает личное время без сети и не подставляет его по чужой ссылке', () => {
		expect(timingSummary(754, null)).toMatchObject({ own: '12:34', mean: null })
		expect(timingSummary(undefined, {
			count: 50, typeShare: null, reliable: true, percentiles: {}, time: { count: 40, meanSec: 720 }
		})).toMatchObject({ own: null, mean: '12:00' })
	})
})
