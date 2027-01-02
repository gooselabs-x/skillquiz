import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, it } from 'vitest'
// @ts-expect-error у внутреннего модуля pdf-parse нет типов
import pdfParse from 'pdf-parse/lib/pdf-parse.js'
import { resultAuditCases } from '../fixtures/result-audit'
import { withSummaries } from '@/lib/account/summary'
import { encodeAnswers } from '@/lib/quiz/codec'
import { buildResult, resultHeadline } from '@/lib/quiz/engine'
import { formatDescription } from '@/lib/utils'
import { pdfAssets } from '@/lib/quiz/pdf-assets'
import { buildResultPdf } from '@/lib/quiz/pdf'

const plain = (s: string) => s.replace(/\s/g, '')

it.each(resultAuditCases)('$name: расчёт, трактовка и PDF', async ({ quiz, answers, title, value }) => {
	const result = buildResult(quiz, answers)
	const { blocks } = result
	const hero = blocks[0]
	if (hero.type !== 'hero') throw new Error('Нет итогового блока')
	expect(resultHeadline(result)).toMatchObject({ title, value: value ?? null })
	const expected = [title, formatDescription(hero.data.summary), ...(value ? [value] : [])]
	const forbidden: string[] = []
	for (const block of blocks) {
		if (block.type === 'text') expected.push(...block.data.paragraphs)
	}
	if (quiz.slug === 'temperament') forbidden.push('нервная система')
	const chart = blocks.find(b => b.type === 'scaleChart')
	if (quiz.slug === 'stress-level') {
		expect(blocks.find(b => b.type === 'disclaimer')?.data.seekHelp).toBe(answers.reduce((a, b) => a + b, 0) >= 36)
	}
	if (quiz.slug === 'temperament') {
		const scores = [0, 1, 2, 3].map(i => answers.filter(a => a === i).length * 5).sort((a, b) => b - a)
		expect(chart?.data.items.map(i => i.percent)).toEqual(scores)
		if (scores[0] === scores[1] || scores[1] === 0) {
			expect(blocks.find(b => b.type === 'secondary')).toBeUndefined()
			forbidden.push('Второй по выраженности тип')
		}
		if (scores[0] === scores[1]) forbidden.push('Подходящие профессии', 'Ваш тип')
	}
	if (quiz.slug === 'personality-type') {
		const total = answers.reduce((sum, a, i) => sum + Object.values(quiz.questions[i].options[a].points)[0]!, 0) / 5
		const band = total <= 12 ? 'Низкая' : total <= 23 ? 'Средняя' : 'Высокая'
		expect(chart?.data.items.map(i => i.level)).toEqual(Array(5).fill(band))
		expect(hero.data.summary).toContain('У всех пяти черт одинаковый результат')
		forbidden.push('Где пригодится ваша самая сильная черта?')
		for (const item of chart?.data.items ?? []) if (item.detail?.text) expected.push(item.detail.text)
	}
	if (quiz.slug === 'iq') {
		const reviews = blocks.filter(b => b.type === 'answerReview').flatMap(b => b.data.items)
		expect(reviews).toHaveLength(30)
		expect(reviews.filter(i => i.correct)).toHaveLength(Number(value?.split(' ')[0]))
		const strengths = blocks.find(b => b.type === 'strengths')?.data
		if (value === '0 из 30') expect(strengths?.strengths[0]).toContain('нет верных ответов')
		if (value === '30 из 30') expect(strengths?.growth[0]).toContain('Все задания решены верно')
	}
	if (quiz.slug === 'financial-cushion') {
		const breakdown = blocks.find(b => b.type === 'breakdown')
		expect(breakdown?.data.items).toHaveLength(4)
		for (const row of breakdown?.data.items ?? []) expected.push(row.label, row.value)
	}

	const code = encodeAnswers(answers)
	if (quiz.kind !== 'profile') {
		const [row] = withSummaries([{ quiz: quiz.slug, code, at: null }])
		expect(row.summary).toMatchObject({ title, value: value ?? null })
	}
	const url = `https://skillquiz.ru/tests/${quiz.slug}/result/${code}`
	const pdf = buildResultPdf(result, { quizTitle: quiz.title, url, ...await pdfAssets(result), date: new Date('2027-01-02') })
	const bytes = Buffer.from(pdf.output('arraybuffer'))
	const { text, numpages } = await pdfParse(bytes)
	expect(numpages).toBe(pdf.getNumberOfPages())
	for (const fragment of expected) expect(plain(text).includes(plain(fragment)), fragment).toBe(true)
	for (const fragment of forbidden) expect(plain(text).includes(plain(fragment)), fragment).toBe(false)
	if (process.env.RESULT_AUDIT_DIR) {
		await mkdir(process.env.RESULT_AUDIT_DIR, { recursive: true })
		await writeFile(join(process.env.RESULT_AUDIT_DIR, `${quiz.slug}-${code}.pdf`), bytes)
	}
})
