import { describe, expect, it } from 'vitest'
import {
	AGREE_5,
	ANSWER_SCALES,
	FREQUENCY_5,
	likert,
	likertLevel,
	type AnswerScale
} from '@/lib/quiz/define'
import { isStandardScale } from '@/lib/quiz/question-layout'

describe('Готовые шкалы ответов', () => {
	for (const preset of Object.keys(ANSWER_SCALES) as AnswerScale[]) {
		it(preset, () => {
			const labels = [...ANSWER_SCALES[preset]]
			const direct = likertLevel('Вопрос', { preset })
			const reversed = likert('focus', 'Вопрос', { preset, reverse: true })
			expect(new Set(labels).size).toBe(5)
			expect(isStandardScale(labels)).toBe(true)
			expect(isStandardScale([...labels].reverse())).toBe(true)
			expect(direct.answerLayout).toBe('slider')
			expect(reversed.answerLayout).toBe('slider')
			expect(direct.options.map(o => o.text)).toEqual(labels)
			expect(reversed.options.map(o => o.text)).toEqual(labels)
			expect(direct.options.map(o => o.score)).toEqual([0, 1, 2, 3, 4])
			expect(reversed.options.map(o => o.points.focus)).toEqual([4, 3, 2, 1, 0])
		})
	}

	it('сохраняет прежние подписи при вызове без preset', () => {
		expect(likertLevel('Вопрос').options.map(o => o.text)).toEqual(AGREE_5)
		expect(
			likertLevel('Вопрос', { labels: FREQUENCY_5 }).options.at(-1)?.text
		).toBe('Почти всегда')
	})
})
