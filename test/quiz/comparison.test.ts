import { describe, expect, it } from 'vitest'
import type { ComparisonData } from '@/lib/quiz/blocks'
import {
	compareScores,
	comparisonSummary,
	comparisonText
} from '@/lib/quiz/comparison'
import { MIN_SAMPLE } from '@/lib/quiz/stats-types'

const data: ComparisonData = {
	quiz: 'stress-level',
	quizTitle: 'Тест на уровень стресса',
	kind: 'level',
	type: null,
	metrics: [{ key: 'main', label: 'Уровень стресса', value: 42 }]
}
const stats = {
	count: MIN_SAMPLE,
	reliable: true,
	percentiles: { main: 70 },
	comparisons: { main: { direction: 'higher' as const, value: 70 } },
	typeShare: null
}

describe('Сравнение в результатах и PDF', () => {
	it('не выдаёт случайные ответы за реальные данные', () => {
		for (const source of [
			null,
			{ ...stats, offline: true },
			{ ...stats, count: MIN_SAMPLE - 1 },
			{ ...stats, reliable: false },
			{ ...stats, comparisons: {} }
		]) {
			expect(comparisonSummary(data, source)).toMatchObject({
				rows: [],
				share: null
			})
		}
	})
	it('показывает только шкалы с достаточным числом ответов', () => {
		const metrics = [
			...data.metrics,
			{ key: 'other', label: 'Другая шкала', value: 20 }
		]
		expect(comparisonSummary({ ...data, metrics }, stats).rows).toMatchObject([
			{ key: 'main', label: 'Уровень стресса', value: 70 }
		])
	})
	it('сравнивает только строго меньшие и большие значения', () => {
		const scores = [
			...Array(68).fill(10),
			...Array(14).fill(20),
			...Array(18).fill(30)
		]
		expect(compareScores(scores, 20)).toEqual({
			direction: 'higher',
			value: 68
		})
		expect(compareScores(scores, 15)).toEqual({
			direction: 'higher',
			value: 68
		})
		expect(
			compareScores(
				scores.map(v => -v),
				-20
			)
		).toEqual({ direction: 'lower', value: 68 })
		expect(compareScores(Array(MIN_SAMPLE - 1).fill(20), 20)).toBeNull()
		expect(compareScores(Array(30).fill(20), 20)).toEqual({
			direction: 'equal',
			value: 100
		})
		expect(compareScores(scores, 10)).toEqual({ direction: 'equal', value: 68 })
	})
	it('объясняет направление сравнения обычными словами', () => {
		expect(comparisonText(data, { direction: 'higher', value: 68 }).text).toBe(
			'Ваш уровень стресса выше, чем примерно у 68% участников теста.'
		)
		expect(comparisonText(data, { direction: 'lower', value: 82 }).text).toBe(
			'Ваш уровень стресса ниже, чем примерно у 82% участников теста.'
		)
		expect(comparisonText(data, { direction: 'equal', value: 100 }).text).toBe(
			'Такой же результат у всех участников теста.'
		)
	})
	it('сохраняет реальную нулевую долю типа', () => {
		const result = comparisonSummary(
			{ ...data, metrics: [], type: { id: 'a', title: 'Тип А' } },
			{ ...stats, typeShare: 0 }
		)
		expect(result.share).toEqual({ title: 'Тип А', value: 0 })
	})
})
