import { describe, expect, it } from 'vitest'
import { pdfAssets } from '@/scripts/result-gallery/pdf-assets'
// pdf-parse/index.js при импорте читает тестовый файл из своей папки
// @ts-ignore нет типов для внутреннего модуля
import pdfParse from 'pdf-parse/lib/pdf-parse.js'
import { QUIZZES } from '@/content/quizzes'
import { encodeAnswers } from '@/lib/quiz/codec'
import { buildResult } from '@/lib/quiz/engine'
import { buildResultPdf } from '@/lib/quiz/pdf'

describe('PDF результата', () => {
	for (const quiz of QUIZZES) {
		it(`${quiz.slug}: файл больше 10 КБ, в тексте кириллица и итог`, async () => {
			const answers = quiz.questions.map(q => q.options.length - 1)
			const result = buildResult(quiz, answers)
			const url = `https://skillquiz.ru/tests/${quiz.slug}/result/${encodeAnswers(answers)}`
			const doc = buildResultPdf(result, {
				quizTitle: quiz.title,
				url,
				durationSec: 754,
				stats: quiz.slug === 'stress-level' ? {
					count: 100, reliable: true, percentiles: { main: 18 }, typeShare: null,
					comparisons: { main: { direction: 'lower', value: 82 } }
				} : null,
				date: new Date('2026-11-21'),
				...await pdfAssets(result)
			})
			const buf = Buffer.from(doc.output('arraybuffer'))
			expect(buf.toString('latin1').split(`/URI (${url})`).length - 1).toBe(doc.getNumberOfPages())
			expect(buf.length).toBeGreaterThan(10 * 1024)
			const { text } = await pdfParse(buf)
			expect(text).toMatch(/[а-яё]{4,}/i)
			const plain = text.replace(/\s/g, '')
			expect(plain.match(/skillquiz\.ru/g)).toHaveLength(doc.getNumberOfPages())
			expect(plain).not.toContain('Открытьрезультатнасайте')
			expect(plain).not.toMatch(/процентил/i)
			if (quiz.slug === 'stress-level') {
				expect(plain).toContain('Вашуровеньстрессаниже,чемпримерноу82%участниковтеста')
			}
			expect(plain.includes('12:34')).toBe(quiz.slug === 'iq')
			for (const { type, data } of result.blocks) {
				if (type === 'gauge' && data.scoreLabel) {
					expect(plain).toContain(data.scoreLabel.replace(/\s/g, ''))
					for (const segment of data.segments) expect(plain).toContain(`от${segment.from}%`)
				}
				if (type === 'answerReview' && data.topic) {
					const heading = `${data.topic.label}: ${data.correctCount} из ${data.total} верно`
					expect(plain).toContain(heading.replace(/\s/g, ''))
				}
				if (type !== 'scaleChart') continue
				expect(plain).toContain(data.title.replace(/\s/g, ''))
				for (const { detail } of data.items) {
					if (!detail) continue
					for (const part of [detail.text, detail.note, detail.tip]) {
						if (part) expect(plain).toContain(part.replace(/\s/g, ''))
					}
				}
			}
			const hero = result.blocks[0]
			if (hero.type !== 'hero') throw new Error('нет итога')
			// Первое слово итога должно найтись в тексте PDF
			const firstWord = hero.data.title.split(/\s+/)[0]
			expect(text.replace(/\s+/g, ' ')).toContain(firstWord)
		})
	}
})
