import { existsSync } from 'node:fs'
import { expect, it } from 'vitest'
import { QUIZZES } from '@/content/quizzes'
import { buildResult } from '@/lib/quiz/engine'
import { exampleAnswers } from '@/lib/quiz/example'
import { pdfSources } from '@/lib/quiz/pdf-art'
import { resultArt, RESULT_ICONS } from '@/lib/quiz/result-art'

it('для каждой карточки есть анимация в двух форматах и тот же рисунок в PDF', () => {
	const used = new Set<string>()
	const temperament = QUIZZES.find(quiz => quiz.slug === 'temperament')!
	const cases = [
		...QUIZZES.map(quiz => ({ quiz, answers: exampleAnswers(quiz) })),
		{ quiz: temperament, answers: temperament.questions.map(() => 0) }
	]
	for (const { quiz, answers } of cases) {
		const result = buildResult(quiz, answers)
		const art = resultArt(result.quiz, result.category, result.blocks)
		const pdf = pdfSources(result)
		const pair = result.blocks.some(b => b.type === 'strengths')
		if (pair) {
			expect(art.strengths).toBeDefined()
			expect(art.growth).toBeDefined()
			expect(art.strengths?.still).not.toBe(art.growth?.still)
			expect(art.recommendations).toBeUndefined()
		} else {
			expect(art.strengths).toBeUndefined()
			expect(art.growth).toBeUndefined()
			if (result.blocks.some(b => b.type === 'recommendations')) {
				expect(art.recommendations).toBeDefined()
			} else {
				expect(quiz.slug).toBe('temperament')
				expect(result.blocks[0]).toMatchObject({ data: { title: 'Смешанный темперамент' } })
				expect(art.recommendations).toBeUndefined()
			}
		}
		for (const key of ['strengths', 'growth', 'recommendations'] as const) {
			const files = art[key]
			if (!files) {
				expect(pdf[key]).toBeUndefined()
				continue
			}
			used.add(files.still)
			expect(pdf[key]).toEqual({ src: files.still })
			for (const path of Object.values(files))
				expect(existsSync('public' + path), path).toBe(true)
		}
	}
	expect(used).toEqual(
		new Set(RESULT_ICONS.map(id => '/images/result-icons/' + id + '.webp'))
	)
})

it.each(['stress-level', 'financial-cushion', 'risk-profile'])('%s использует объёмный знак предупреждения на сайте и в PDF', slug => {
	const quiz = QUIZZES.find(q => q.slug === slug)!
	const result = buildResult(quiz, exampleAnswers(quiz))
	const { notice } = resultArt(result.quiz, result.category, result.blocks)
	expect(notice?.still).toBe('/images/result-icons/warning.webp')
	expect(pdfSources(result).notice).toEqual({ src: notice?.still })
	for (const src of Object.values(notice!)) expect(existsSync('public' + src)).toBe(true)
})
