/** Раскладка PDF в миллиметрах, кегли в пунктах. Текст и диаграммы остаются векторными. */
import { studies, studyNote, timerNote, timingSummary } from './timing'
import { comparisonSummary } from './comparison'
import type { jsPDF } from 'jspdf'
import type { AnswerReviewData, QuizResult, ResultBlock } from './blocks'
import type { StatsResponse } from './stats-types'
import type { PdfArtwork } from './pdf-art'
import { CATEGORY_UI } from './category-ui'
import { charts } from './pdf-charts'
import {
	clean, green, ink, INNER, layout, muted, orange, PAD, red, stack, tint, white,
	type Color, type PdfFonts, type Piece, type Section
} from './pdf-layout'

export type { PdfFonts } from './pdf-layout'

export interface PdfOptions {
	quizTitle: string
	url: string
	date: Date
	logo: string
	fonts: PdfFonts
	art: PdfArtwork
	stats?: StatsResponse | null
	durationSec?: number
}

export function buildResultPdf(result: QuizResult, opts: PdfOptions): jsPDF {
	const l = layout(opts.fonts, opts.art)
	const { doc, text, width, font, image, box, card } = l
	const color = CATEGORY_UI[result.category].color
	const accent = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16)) as Color
	const { gauge, radar, bar } = charts(l, accent)
	doc.setProperties({ title: `${opts.quizTitle}: результат`, creator: 'SkillQuiz', subject: opts.url })

	function row(label: string, value: string, size = 10.5, style: 'heading' | 'semibold' = 'semibold'): Piece {
		const vw = width(value, size, style)
		const below = vw > INNER * 0.47
		const title = text(label, below ? INNER : INNER - vw - 5, size, style)
		const rhs = text(value, Math.min(vw + 1, INNER), size, style)
		if (below) return stack([title, rhs], 1)
		return { h: Math.max(title.h, rhs.h), draw(x, y) {
			title.draw(x, y)
			rhs.draw(x + INNER - vw, y)
		} }
	}

	function bullet(label: string, mark: number | 'plus' | 'target' | 'dot', w = INNER): Piece {
		const pad = mark === 'dot' ? 5 : 8
		const body = text(label, w - pad, w < INNER ? 9.5 : 10.5)
		return { h: Math.max(6, body.h), draw(x, y) {
			if (typeof mark === 'number') {
				box(x, y, 5.7, 5.7, accent, 2.85, 0.35)
				font(8, 'semibold')
				doc.text(String(mark), x + 2.85, y + 3.8, { align: 'center' })
			} else if (mark === 'dot') doc.setFillColor(...ink).circle(x + 1.3, y + 2.5, 0.78, 'F')
			else image(mark, x, y, 4.7)
			body.draw(x + pad, y)
		} }
	}

	function review(item: AnswerReviewData['items'][number]): Piece {
		const side = item.figure ? item.figure.type === 'matrix' ? 41 : 30 : 0
		const offset = side ? side + 5 : 0
		const w = INNER - 8 - offset
		const visual = Boolean(item.yourFigure || item.correctFigure)
		const half = visual && !item.correct
		const answer = (own: boolean): Piece => {
			const key = own ? 'yourFigure' : 'correctFigure'
			const hasImage = Boolean(item[key])
			const label = own ? 'Ваш ответ' : 'Верно'
			const value = own ? item.yourAnswer : item.correctAnswer
			const fg = own && !item.correct ? red : green
			const col = half ? w / 2 - 2 : w
			const body = hasImage
				? stack([text(label, col - 19, 9, 'semibold', fg), text(value, col - 19, 9.5, 'semibold')], 0.5)
				: text(`${label}: ${value}${own ? item.correct ? ' (верно)' : ' (неверно)' : ''}`, col, 9.5, 'semibold', fg)
			const h = Math.max(body.h, hasImage ? 16 : 0)
			return { h, draw(x, y) {
				if (hasImage) {
					box(x, y, 16, 16, white, 2.5, 0.36)
					image(item.n + key, x + 0.8, y + 0.8, 14.4)
				}
				body.draw(x + (hasImage ? 19 : 0), y + (h - body.h) / 2)
			} }
		}
		const own = answer(true)
		const correct = item.correct ? null : answer(false)
		const answers = !correct ? own : !half ? stack([own, correct], 1) : {
			h: Math.max(own.h, correct.h),
			draw(x: number, y: number) {
				own.draw(x, y)
				correct.draw(x + w / 2 + 2, y)
			}
		}
		const body = stack([text(`${item.n}. ${item.question}`, w, 10.5, 'semibold'), answers, text(item.explanation, w, 9.5, 'regular', muted)], 2.4)
		const h = Math.max(side, body.h) + 8
		return { h, draw(x, y) {
			box(x, y, INNER, h, tint(item.correct ? green : red, 0.055), 3.5, 0.32)
			if (item.figure) image(item.n + 'figure', x + 4, y + (h - side) / 2, side)
			body.draw(x + 4 + offset, y + (h - body.h) / 2)
		} }
	}

	function section(block: ResultBlock): Section {
		switch (block.type) {
			case 'hero': {
				const d = block.data
				const eyebrow = text(d.eyebrow.toUpperCase(), INNER - 13, 9.5, 'semibold')
				const badge: Piece = { h: Math.max(9, eyebrow.h), draw(x, y) {
					box(x, y, 9, 9, white, 2.4, 0.4)
					image('hero', x + 1.6, y + 1.6, 5.8)
					eyebrow.draw(x + 12, y + Math.max(0, (9 - eyebrow.h) / 2))
				} }
				const title = d.value ? row(d.title, d.value, 22, 'heading') : text(d.title, INNER, 22, 'heading')
				return { fill: accent, items: [stack([badge, title, text(d.summary, INNER, 11.5)], 3)] }
			}
			case 'timing': {
				const { own, mean, note } = timingSummary(opts.durationSec, opts.stats)
				const items: Piece[] = []
				if (own) items.push(row('Ваше время', own, 12))
				if (mean) items.push(row('Среднее по SkillQuiz', mean, 12))
				items.push(text((own ? timerNote + ' ' : '') + note))
				for (const study of studies) items.push(text(study.label + ' — ' + study.text, INNER, 9.5))
				items.push(text(studyNote, INNER, 9.5, 'regular', muted))
				return { title: block.data.title, icon: 'timer', items: [stack(items, 1.6)] }
			}
			case 'gauge':
				return { title: block.data.label, items: [gauge(block.data)] }
			case 'scaleChart': {
				const d = block.data
				const items = d.chart === 'bars' ? d.items.map(s =>
					bar(s.label, s.percent + '%' + (s.level ? ' · ' + s.level : ''), s.percent)
				) : [radar(d)]
				for (const s of d.items) {
					if (!s.detail) continue
					const parts = [row(s.label, `${s.level} · ${s.percent}%`), text(s.detail.text)]
					if (s.detail.note) parts.push(text(s.detail.note, INNER, 10, 'regular', muted))
					if (s.detail.tip) parts.push(text(s.detail.tip))
					items.push(stack(parts, 1.4))
				}
				return { title: d.title, items, gap: d.focusId ? 5 : 2 }
			}
			case 'scaleDetails':
				return { title: block.data.title, items: block.data.items.map(s =>
					stack([row(s.label, `${s.level} · ${s.percent}%`), text(s.text, INNER, 10, 'regular', muted)])
				) }
			case 'text':
				return { title: block.data.title, items: block.data.paragraphs.map(p => text(p)) }
			case 'list':
			case 'recommendations':
				return { title: block.data.title, items: block.data.items.map((s, i) =>
					bullet(s, block.type === 'list' ? 'dot' : i + 1)
				) }
			case 'strengths': {
				const w = 90
				const a = stack(block.data.strengths.map(s => bullet(s, 'plus', w - 2 * PAD)))
				const b = stack(block.data.growth.map(s => bullet(s, 'target', w - 2 * PAD)))
				const h = Math.max(a.h, b.h)
				const first = card({ title: 'Сильные стороны', icon: 'strengths', items: [] }, { ...a, h }, w)
				const second = card({ title: 'Зоны роста', icon: 'growth', items: [] }, { ...b, h }, w)
				return { bare: true, items: [{ h: first.h, draw(x, y) {
					first.draw(x, y)
					second.draw(x + w + 4, y)
				} }] }
			}
			case 'secondary':
				return { title: block.data.title, items: [stack([
					row(block.data.typeTitle, `${block.data.percent}% ответов`, 12),
					text(block.data.text, INNER, 10.5, 'regular', muted)
				])] }
			case 'comparison': {
				const { rows, share, note } = comparisonSummary(block.data, opts.stats)
				const items = rows.map(r => bar(r.label, `${r.value}-й процентиль`, r.value))
				if (share) items.push(text(`Тип «${share.title}» встречается в ${share.value}% результатов.`))
				items.push(text(note, INNER, 9.5, 'regular', muted))
				return { title: 'Сравнение с другими', icon: 'people', items }
			}
			case 'answerReview':
				return {
					title: `${block.data.topic?.label ?? 'Разбор ответов'}: ${block.data.correctCount} из ${block.data.total} верно`,
					items: block.data.items.map(review)
				}
			case 'breakdown':
				return { title: block.data.title, items: block.data.items.map(({ label, value }, i) => {
					const valueW = width(value, 10.5, 'semibold')
					const name = text(label, INNER - valueW - 5, 10.5, 'regular', muted)
					return { h: name.h + 2, draw(x, y) {
						if (i) doc.setDrawColor(...ink).setLineWidth(0.25).line(x, y - 1.5, x + INNER, y - 1.5)
						name.draw(x, y + 1)
						font(10.5, 'semibold')
						doc.text(clean(value), x + INNER, y + 4.8, { align: 'right' })
					} }
				}) }
			case 'disclaimer': {
				const note = block.data.kind === 'psychology'
					? 'Это не диагноз и не замена консультации специалиста. Тест помогает посмотреть на себя со стороны, но учитывает только ваши ответы на вопросы, а не всю жизненную ситуацию.'
					: 'Это не индивидуальная инвестиционная или финансовая рекомендация. Расчёт ориентировочный и строится только на ваших ответах.'
				const lines = [text(note, INNER - 8, 9.5, 'regular', muted)]
				if (block.data.seekHelp) lines.push(text('Ваш результат говорит о том, что стоит поговорить с психологом или врачом. Если вам сейчас очень плохо или появились мысли о самоповреждении, звоните 112.', INNER - 8, 9.5, 'semibold'))
				const body = stack(lines)
				return { fill: block.data.seekHelp ? tint(orange, 0.1) : [248, 247, 245], items: [{
					h: body.h, draw(x, y) { image('notice', x, y, 5); body.draw(x + 8, y) }
				}] }
			}
			default: {
				const never: never = block
				return never
			}
		}
	}

	l.pages(result.blocks.map(section))
	const pages = doc.getNumberOfPages()
	const date = opts.date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
	for (let i = 1; i <= pages; i++) {
		doc.setPage(i)
		doc.addImage(opts.logo, 'PNG', 13, 9, 9, 9, 'logo')
		font(14, 'semibold')
		doc.text('SkillQuiz', 24, 15.4)
		font(9, 'regular', muted)
		doc.text(clean(date), 197, 15, { align: 'right' })
		const title = text(opts.quizTitle, 99, 9, 'semibold', muted)
		title.draw(56, 13.5 - title.h / 2)
		font(8.5, 'semibold', muted)
		const domain = 'skillquiz.ru'
		const size = doc.getTextWidth(domain)
		doc.text(domain, 13, 289)
		doc.setDrawColor(...muted).setLineWidth(0.18).line(13, 289.8, 13 + size, 289.8)
		doc.link(13, 285, size, 6, { url: opts.url })
		font(8.5, 'regular', muted)
		doc.text(`${i} / ${pages}`, 197, 289, { align: 'right' })
	}
	return doc
}

export async function downloadResultPdf(result: QuizResult, opts: Omit<PdfOptions, 'fonts' | 'logo' | 'art'>, fileName: string) {
	const { browserPdfAssets } = await import('./pdf-browser')
	const assets = await browserPdfAssets(result)
	buildResultPdf(result, { ...opts, ...assets }).save(fileName)
}
