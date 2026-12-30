import { describe, expect, it } from 'vitest'
import quiz from '@/content/quizzes/jealousy'
import { buildResult, scoreIndex } from '@/lib/quiz/engine'
import { exampleAnswers, quizExample } from '@/lib/quiz/example'

type Scale = keyof typeof quiz.scales

// Один балл из двадцати на шкале даёт 5%. Учитываем и обратные утверждения.
function answersFor(percent: Partial<Record<Scale, number>>) {
	const remaining = { ...percent }
	return quiz.questions.map(q => {
		const id = Object.keys(q.options[0].points)[0] as Scale
		const points = Math.min(4, (remaining[id] ?? 0) / 5)
		remaining[id] = (remaining[id] ?? 0) - 5 * points
		return q.options.findIndex(o => o.points[id] === points)
	})
}

function report(answers: number[]) {
	const { blocks } = buildResult(quiz, answers)
	const hero = blocks.find(b => b.type === 'hero')!.data
	const chart = blocks.find(b => b.type === 'scaleChart')!.data
	const tips = blocks.find(b => b.type === 'recommendations')!.data.items
	const disclaimer = blocks.find(b => b.type === 'disclaimer')!.data
	return { blocks, hero, chart, tips, disclaimer }
}

describe('Разбор ревности', () => {
	it.each([0, 30, 35, 50, 60, 65, 100])('равные баллы — %i%%', n => {
		const answers = answersFor(Object.fromEntries(Object.keys(quiz.scales).map(id => [id, n])))
		const { blocks, hero, chart, tips, disclaimer } = report(answers)
		expect(hero.value).toBe(n + '%')
		expect(hero.summary).toContain('одинаковый результат')
		expect(blocks.some(b => b.type === 'strengths' || b.type === 'scaleDetails')).toBe(false)
		expect(disclaimer.seekHelp).toBe(n >= 65)
		for (const item of chart.items) {
			const scale = quiz.scales[item.id as Scale]
			expect(item.percent).toBe(n)
			expect(item.detail?.text).toBe(scale.bands[n < 35 ? 0 : n < 65 ? 1 : 2].text)
			expect(item.detail?.note).toBe(n < 35 ? scale.strength : n >= 65 ? scale.growth : undefined)
			expect(item.detail?.tip).toBe(n >= 35 ? scale.tips[0] : undefined)
		}
		expect(tips.length).toBe(n >= 65 ? 4 : 3)
	})

	it('не теряет проверки за низким средним и не делает выводов о доверии', () => {
		const { hero, chart, tips } = report(answersFor({ checking: 100 }))
		expect(hero.value).toBe('17%')
		expect(hero.summary).toContain('«Проверки»\u00a0(100%)')
		expect(hero.summary).not.toMatch(/довери/i)
		expect(chart.focusId).toBe('checking')
		expect(tips[0]).toBe(quiz.scales.checking.tips[1])
	})

	it('выделяет проверки с 65%, сохраняя информацию о максимуме', () => {
		const profile = { comparison: 90, checking: 60 }
		expect(report(answersFor(profile)).chart.focusId).toBe('comparison')
		const { hero, chart } = report(answersFor({ ...profile, checking: 65 }))
		expect(chart.focusId).toBe('checking')
		expect(hero.summary).toContain('«Сравнение с другими»\u00a0(90%)')
		expect(hero.summary).toContain('«Проверки»\u00a0(65%)')
	})

	it('два одинаковых максимума не дают произвольного совета', () => {
		const { hero, tips } = report(answersFor({ past: 80, thoughts: 80 }))
		expect(hero.summary).toContain('«Подозрения» и «Ревность к прошлому»')
		expect(tips).toEqual(quiz.bands.normal.recommendations)
	})

	it.each([
		[30, 'calm', '25%'], [31, 'normal', '26%'],
		[60, 'normal', '50%'], [61, 'strong', '51%'],
		[77, 'strong', '64%'], [78, 'burning', '65%']
	] as const)('порог по сумме %i из 120', (total, band, expected) => {
		const answers = answersFor(Object.fromEntries(Object.keys(quiz.scales).map((id, i) =>
			[id, Math.min(20, Math.max(0, total - 20 * i)) * 5]
		)))
		expect(scoreIndex(quiz, answers).bandId).toBe(band)
		expect(report(answers).hero.value).toBe(expected)
	})

	it('цифры совпадают с публичным примером', () => {
		const { chart, hero, tips } = report(exampleAnswers(quiz))
		expect(hero.value).toBe('48%')
		expect(hero.summary).toContain('«Сравнение с другими»\u00a0(75%).')
		expect(hero.summary).not.toContain('—')
		expect(chart.items.map(x => x.percent)).toEqual([55, 25, 25, 75, 55, 55])
		expect(chart.items.map(x => x.percent)).toEqual(quizExample(quiz).rows.map(r => r.percent))
		expect(chart.focusId).toBe('comparison')
		expect(tips[0]).toBe(quiz.scales.comparison.tips[1])
	})
})
