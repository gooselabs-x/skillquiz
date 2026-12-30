import { describe, expect, it } from 'vitest'
import type { ComparisonData } from '@/lib/quiz/blocks'
import { comparisonSummary } from '@/lib/quiz/comparison'
import { MIN_SAMPLE } from '@/lib/quiz/stats-types'

const data: ComparisonData = {
	quiz: 'stress-level',
	kind: 'level',
	type: null,
	metrics: [{ key: 'main', label: 'Уровень стресса', value: 42 }]
}
const stats = {
	count: MIN_SAMPLE,
	reliable: true,
	percentiles: { main: 70 },
	typeShare: null
}

describe('Сравнение в результатах и PDF', () => {
	it('не выдаёт случайные ответы за реальные данные', () => {
		for (const source of [
			null,
			{ ...stats, offline: true },
			{ ...stats, count: MIN_SAMPLE - 1 },
			{ ...stats, reliable: false },
			{ ...stats, percentiles: {} }
		]) {
			expect(comparisonSummary(data, source)).toMatchObject({
				rows: [],
				share: null
			})
		}
	})
	it('показывает только имеющиеся процентили', () => {
		const metrics = [
			...data.metrics,
			{ key: 'other', label: 'Другая шкала', value: 20 }
		]
		expect(comparisonSummary({ ...data, metrics }, stats).rows).toEqual([
			{ key: 'main', label: 'Уровень стресса', value: 70 }
		])
	})
	it('сохраняет реальную нулевую долю типа', () => {
		const result = comparisonSummary(
			{ ...data, metrics: [], type: { id: 'a', title: 'Тип А' } },
			{ ...stats, typeShare: 0 }
		)
		expect(result.share).toEqual({ title: 'Тип А', value: 0 })
	})
})
