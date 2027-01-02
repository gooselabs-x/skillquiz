import { describe, expect, it } from 'vitest'
import { QUIZZES } from '@/content/quizzes'
import eq from '@/content/quizzes/emotional-intelligence'
import literacy from '@/content/quizzes/financial-literacy'
import iq from '@/content/quizzes/iq'
import personality from '@/content/quizzes/personality-type'
import stress from '@/content/quizzes/stress-level'
import { auditQuiz } from '@/lib/quiz/audit'
import { buildResult, scoreIndex, scoreTypology } from '@/lib/quiz/engine'
import { exampleAnswers } from '@/lib/quiz/example'
import { resultBlockId, resultSections, reviewAnchor } from '@/lib/quiz/result-navigation'
import { resolveResultPlan, resultPattern } from '@/lib/quiz/templates'
import type { AnyQuiz, KnowledgeQuiz } from '@/lib/quiz/types'

const example = (quiz: AnyQuiz) => buildResult(quiz, exampleAnswers(quiz))

describe('Шаблоны результата', () => {
	it.each(QUIZZES)('$slug — план, дополнительные списки и переходы', quiz => {
		const plan = resolveResultPlan(quiz)
		const { blocks } = example(quiz)
		expect(blocks[0].type).toBe('hero')
		const comparison = blocks.findIndex(b => b.type === 'comparison')
		if (comparison >= 0) {
			expect(blocks[comparison + 1]?.type).toBe(quiz.kind === 'knowledge' ? 'answerReview' : 'disclaimer')
			if (plan.slots.includes('gauge')) expect(blocks[comparison - 1].type).toBe('gauge')
		}
		expect(blocks.filter(b => b.type === 'scaleChart')).toHaveLength(plan.charts.length)
		const ids = blocks.map(resultBlockId)
		expect(new Set(ids).size).toBe(blocks.length)
		for (const { href } of resultSections(blocks)) expect(ids).toContain(href.slice(1))
		const temperamentScore = quiz.slug === 'temperament' && quiz.kind === 'typology'
			? scoreTypology(quiz, exampleAnswers(quiz)) : null
		const tied = temperamentScore?.primary.score === temperamentScore?.secondary.score && temperamentScore !== null
		for (const extra of quiz.template?.add ?? []) {
			expect(blocks.filter(b => b.type === 'list' && b.data.title === extra.title)).toHaveLength(tied ? 0 : 1)
		}
		for (const block of blocks) {
			if (block.type !== 'scaleChart') continue
			for (const item of block.data.items) {
				if (item.reviewId) expect(ids).toContain(reviewAnchor(item.reviewId))
			}
		}
	})

	it('профиль объединяет диаграмму и все пять расшифровок без повторного блока', () => {
		const { blocks, metrics } = example(personality)
		const original = example({ ...personality, template: undefined })
		const rows = original.blocks.find(b => b.type === 'scaleDetails')!.data.items
		const chart = blocks.find(b => b.type === 'scaleChart')!.data
		expect(metrics).toEqual(original.metrics)
		expect(chart.chart).toBe('radar')
		expect(chart.items).toHaveLength(5)
		expect(chart.items.map(i => i.detail?.text)).toEqual(rows.map(row => row.text))
		expect(chart.items.find(i => i.id === chart.focusId)?.percent).toBe(Math.max(...rows.map(row => row.percent)))
		expect(blocks.some(b => b.type === 'scaleDetails')).toBe(false)
		expect(resultSections(blocks).filter(s => s.label === 'По шкалам')).toHaveLength(1)
	})

	it('две группы шкал и общий балл EQ используют один и тот же расчёт', () => {
		const { blocks, metrics } = example(eq)
		const charts = blocks.filter(b => b.type === 'scaleChart')
		expect(blocks.filter(b => b.type === 'gauge')).toHaveLength(1)
		expect(charts.map(b => b.data.items.map(x => x.id))).toEqual([
			['awareness', 'control'], ['empathy', 'relations']
		])
		const scored = scoreIndex(eq, exampleAnswers(eq))
		expect(charts.flatMap(b => b.data.items.map(x => x.percent))).toEqual(scored.scales.map(s => Math.round(s.percent)))
		const simple = example({ ...eq, template: undefined })
		expect(simple.metrics).toEqual(metrics)
		expect(simple.blocks.filter(b => b.type === 'scaleChart')).toHaveLength(1)
	})

	it('порядок меняется без правок экрана, подсчёта и PDF', () => {
		const quiz: AnyQuiz = { ...stress, template: {
			omit: ['comparison'],
			order: ['hero', 'description', 'recommendations', 'gauge', 'strengths', 'disclaimer']
		} }
		expect(example(quiz).blocks.map(b => b.type)).toEqual([
			'hero', 'text', 'recommendations', 'gauge', 'strengths', 'disclaimer'
		])
		expect(example(quiz).metrics).toEqual(example(stress).metrics)
	})

	it('вопросы с картинками, в том числе только в ответах, выбирают тематический разбор', () => {
		expect(resultPattern(iq)).toBe('byTopic')
		expect(resultPattern(literacy)).toBe('knowledge')
		const optionFigures = iq.questions.find(q => q.optionFigures)!.optionFigures!
		const quiz: KnowledgeQuiz = { ...literacy, questions: [{ ...literacy.questions[0], optionFigures }] }
		expect(resultPattern(quiz)).toBe('byTopic')
		expect(resultPattern({ ...iq, template: { pattern: 'knowledge' } })).toBe('knowledge')
	})

	it.each([iq, literacy])('$slug — группировка сохраняет рисунки, номера и правильные ответы', quiz => {
		const grouped = example({ ...quiz, template: { pattern: 'byTopic' } })
		const single = example({ ...quiz, template: { pattern: 'knowledge' } })
		expect(single.metrics).toEqual(grouped.metrics)
		const reviews = grouped.blocks.filter(b => b.type === 'answerReview')
		const whole = single.blocks.find(b => b.type === 'answerReview')!.data
		expect(reviews).toHaveLength(Object.keys(quiz.topics).length)
		expect(reviews.flatMap(b => b.data.items).sort((a, b) => a.n - b.n)).toEqual(whole.items)
		expect(reviews.reduce((sum, b) => sum + b.data.correctCount, 0)).toBe(whole.correctCount)
		for (const { data } of reviews) {
			expect(data.total).toBe(data.items.length)
			expect(data.correctCount).toBe(data.items.filter(x => x.correct).length)
			expect(data.items.every(item => quiz.questions[item.n - 1].topic === data.topic?.id)).toBe(true)
		}
	})

	it('аудит не пропускает потерянные, повторные и несовместимые блоки', () => {
		for (const template of [
			{ order: ['hero', 'gauge'] },
			{ order: ['hero', 'gauge', 'gauge', 'description', 'strengths', 'recommendations', 'disclaimer'] },
			{ omit: ['gauge'], add: [{ title: 'Пример', after: 'gauge', items: {} }] },
			{ order: ['hero', 'answerReview'] }
		]) {
			expect(auditQuiz({ ...stress, template } as AnyQuiz).issues.join()).toContain('template')
		}
	})

	it('аудит требует полный набор неповторяющихся шкал и минимум три оси радара', () => {
		for (const keys of [
			['awareness', 'control'], ['awareness', 'control', 'empathy', 'wrong'],
			['awareness', 'control', 'empathy', 'relations', 'control']
		]) {
			const quiz: AnyQuiz = { ...eq, template: { charts: [{ title: 'Диаграмма', view: 'bars', keys }] } }
			expect(auditQuiz(quiz).issues.join()).toContain('диаграмм')
		}
		const charts = [{ title: 'Два', view: 'radar' as const, keys: ['awareness', 'control'] }]
		expect(auditQuiz({ ...eq, template: { charts } }).issues.join()).toContain('три оси')
	})
})

describe('Процент и исходные баллы на шкале стресса', () => {
	it.each([
		[35, '46,7%', 'Умеренный стресс'],
		[36, '48%', 'Высокий уровень стресса'],
		[75, '100%', 'Очень высокий уровень стресса']
	] as const)('%i из 75 соответствует показанному уровню', (points, label, title) => {
		const answers = stress.questions.map((q, i) => q.options.findIndex(o => o.score === Math.min(3, Math.max(0, points - i * 3))))
		const { blocks } = buildResult(stress, answers)
		expect(blocks[0]).toMatchObject({ type: 'hero', data: { value: label, title } })
		expect(blocks.at(-3)).toMatchObject({ type: 'gauge', data: { valueLabel: label, scoreLabel: `${points} из 75 баллов` } })
		expect(blocks.slice(-2).map(b => b.type)).toEqual(['comparison', 'disclaimer'])
	})
})
