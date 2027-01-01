import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { QuestionTemplate } from '@/components/quiz/QuestionTemplate'
import jealousy from '@/content/quizzes/jealousy'
import iq from '@/content/quizzes/iq'
import { auditQuiz } from '@/lib/quiz/audit'
import { getAllQuizzes, toRunner } from '@/lib/quiz/catalog'
import { AGREE_4, AGREE_5, FREQUENCY_4, FREQUENCY_5 } from '@/lib/quiz/define'
import { answerLayout } from '@/lib/quiz/question-layout'
import { quizSchema } from '@/lib/quiz/schema'
import type { Figure } from '@/lib/quiz/figures'
import type { QuestionContent } from '@/lib/quiz/types'

const image = {
	type: 'image',
	src: '/images/figures/knot-still.webp',
	alt: 'Узел',
	width: 384,
	height: 384
} satisfies Figure
const options = [...AGREE_5]
const optionFigures = options.map((_, i) => ({
	...image,
	alt: 'Изображение ' + (i + 1)
}))
const prompts = [
	{ promptLayout: 'text' },
	{ promptLayout: 'image', figure: image },
	{ promptLayout: 'image-text', figure: image }
] as const
const answers = [
	{ answerLayout: 'list' },
	{ answerLayout: 'chips' },
	{ answerLayout: 'faces' },
	{ answerLayout: 'slider' },
	{ answerLayout: 'image', optionFigures },
	{ answerLayout: 'image-text', optionFigures }
] as const

describe('Шаблоны вопросов', () => {
	for (const prompt of prompts)
		for (const answer of answers) {
			it(`${prompt.promptLayout} + ${answer.answerLayout}`, () => {
				const question: QuestionContent = {
					text: 'Что изображено?',
					options,
					...prompt,
					...answer
				}
				const quiz = {
					...jealousy,
					questions: jealousy.questions.map(q => ({
						...q,
						...prompt,
						...answer
					}))
				}
				expect(quizSchema.safeParse(quiz).success).toBe(true)
				expect(toRunner(quiz).questions[0]).toEqual({
					...question,
					text: jealousy.questions[0].text
				})
				const html = renderToStaticMarkup(
					createElement(QuestionTemplate, {
						question,
						selected: 2,
						onChoose: () => {}
					})
				)
				expect(html).toContain(`data-layout="${answer.answerLayout}"`)
				if (answer.answerLayout === 'slider') {
					expect(html).toContain('type="range"')
					expect(html).toContain('aria-valuetext="Отчасти"')
				} else {
					expect(html.match(/role="radio"/g)).toHaveLength(options.length)
					expect(html.match(/aria-checked="true"/g)).toHaveLength(1)
				}
				expect(html.includes('class="sr-only"')).toBe(
					prompt.promptLayout === 'image'
				)
				expect(html.includes('alt="Узел"')).toBe(prompt.promptLayout !== 'text')
				expect(html.includes('alt="Изображение 1"')).toBe(
					'optionFigures' in answer
				)
				expect(html.includes('Отчасти')).toBe(answer.answerLayout !== 'image')
			})
		}

	it('согласие, частота и короткие подписи различаются по смыслу', () => {
		const layout = (...options: string[]) =>
			answerLayout({ text: 'Вопрос', options })
		expect(layout(...AGREE_4)).toBe('slider')
		expect(layout(...AGREE_5)).toBe('slider')
		expect(layout(...FREQUENCY_4)).toBe('slider')
		expect(layout(...FREQUENCY_5)).toBe('slider')
		expect(layout(...[...FREQUENCY_5].reverse())).toBe('slider')
		expect(layout('Меньше часа', 'Час', 'Два часа', 'Больше')).toBe('chips')
		expect(
			answerLayout({
				text: 'Как часто?',
				options: [...FREQUENCY_4],
				answerLayout: 'list'
			})
		).toBe('list')
		expect(layout('Да', 'Нет')).toBe('chips')
		expect(layout('Да', 'Обычно я поступаю совсем иначе')).toBe('list')
		expect(answerLayout(toRunner(iq).questions[0])).toBe('image')
	})

	it('показывает частоту в вопросе 14 о стрессе и отмечает сохранённый ответ', () => {
		const stress = getAllQuizzes().find(q => q.slug === 'stress-level')!
		const question = toRunner(stress).questions[13]
		expect(answerLayout(question)).toBe('slider')
		expect(question.options[1]).toBe('Очень редко')
		const html = renderToStaticMarkup(
			createElement(QuestionTemplate, {
				question,
				selected: 1,
				onChoose: () => {}
			})
		)
		expect(html).toContain('aria-valuetext="Очень редко"')
		expect(html).toContain('max="3"')
		expect(html).toContain('value="1"')
		expect(html).toContain('Ежедневно или почти ежедневно')
		expect(html.match(/data-testid="scale-label"/g)).toHaveLength(4)
		expect(html.match(/aria-pressed="true"/g)).toHaveLength(1)
		expect(html).not.toContain('Предыдущий вариант')
		expect(html).not.toContain('Следующий вариант')
	})

	it('различает градации и сценарии внутри одного теста', () => {
		const quiz = getAllQuizzes().find(q => q.slug === 'social-intelligence')!
		const questions = toRunner(quiz).questions
		expect(answerLayout(questions[0])).toBe('list')
		expect(answerLayout(questions[4])).toBe('slider')
		expect(answerLayout(questions[6])).toBe('slider')
	})

	it('общая настройка шкалы уступает отдельным настройкам, рисункам и паре ответов', () => {
		const options = jealousy.questions[0].options
		const base = { text: 'Оцените', options: options.slice(0, 3) }
		const quiz = toRunner({
			...jealousy,
			defaultAnswerLayout: 'slider',
			questions: [
				base,
				{ ...base, answerLayout: 'list' },
				{ ...base, options, optionFigures },
				{ ...base, options: options.slice(0, 2) }
			]
		})
		expect(quiz.questions.map(answerLayout)).toEqual(['slider', 'list', 'image', 'chips'])
	})

	it('просит автора разметить собственную шкалу перед сборкой', () => {
		const [first, ...rest] = jealousy.questions
		const question = {
			...first,
			answerLayout: undefined,
			options: first.options.map((o, i) => ({ ...o, text: 'Вариант ' + i }))
		}
		const { issues } = auditQuiz({
			...jealousy,
			questions: [question, ...rest]
		})
		expect(issues).toContainEqual(
			expect.stringContaining('укажите answerLayout')
		)
	})

	it('передаёт в браузер исходный порядок без баллов и ключей', () => {
		for (const quiz of getAllQuizzes()) {
			toRunner(quiz).questions.forEach((question, i) => {
				expect(question.options).toEqual(
					quiz.questions[i].options.map(o =>
						typeof o === 'string' ? o : o.text
					)
				)
				expect(question).not.toHaveProperty('correct')
				expect(question).not.toHaveProperty('explanation')
			})
		}
	})

	it('отклоняет несовместимые настройки', () => {
		for (const patch of [
			{ promptLayout: 'image' },
			{ promptLayout: 'text', figure: image },
			{ figure: { ...image, alt: '' } },
			{ answerLayout: 'image-text' },
			{
				answerLayout: 'slider',
				options: jealousy.questions[0].options.slice(0, 2)
			},
			{ answerLayout: 'slider', optionFigures },
			{ optionFigures: [image] },
			{ optionFigures, answerLayout: 'chips' },
			{
				answerLayout: 'faces',
				options: jealousy.questions[0].options.slice(0, 3)
			}
		]) {
			const [first, ...rest] = jealousy.questions
			expect(
				quizSchema.safeParse({
					...jealousy,
					questions: [{ ...first, ...patch }, ...rest]
				}).success
			).toBe(false)
		}
	})
})
