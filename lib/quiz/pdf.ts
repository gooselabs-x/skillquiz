/** Раскладка PDF в миллиметрах, кегли в пунктах. Текст и диаграммы остаются векторными. */
import { formatDescription } from '../utils'
import { resultFills } from './gauge'
import { CARD_TITLES, usesWarningIcon } from './result-art'
import { studies, studyNote, timerNote, timingSummary } from './timing'
import { comparisonSummary } from './comparison'
import type { jsPDF } from 'jspdf'
import type { AnswerReviewData, HeroData, QuizResult, ResultBlock } from './blocks'
import type { StatsResponse } from './stats-types'
import type { PdfArtwork } from './pdf-art'
import { CATEGORY_UI } from './category-ui'
import { highlightParts } from './highlights'
import { charts } from './pdf-charts'
import {
	clean, ink, INNER, layout, muted, PAD, stack, tint, white,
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

	function hero(data: HeroData): Piece {
		const side = 34
		const w = INNER - side - 5
		const percent = data.value?.endsWith('%')
		const digits = percent ? data.value?.slice(0, -1) : data.value
		const heading = text(data.title, w, 20, 'heading')
		const value = digits && text(digits, w, percent ? 30 : 19, 'heading')
		const caption = data.valueCaption && text(data.valueCaption, w, 8, 'semibold')
		const numberW = digits ? width(digits, percent ? 30 : 19, 'heading') + (percent ? 6 : 0) : 0
		const scoreW = Math.max(numberW, data.valueCaption ? width(data.valueCaption, 8, 'semibold') : 0)
		const offset = digits ? scoreW + 10 : 0
		const description = text(formatDescription(data.summary), w - offset, 10.5)
		const scoreH = (value ? value.h : 0) + (caption ? caption.h + 1 : 0)
		const detail: Piece = {
			h: Math.max(scoreH, description.h),
			draw(x, y) {
				if (value && digits) {
					const top = y + (detail.h - scoreH) / 2
					value.draw(x, top)
					if (percent) text('%', 8, 13, 'heading').draw(x + numberW - 5.5, top + 0.6)
					if (caption) caption.draw(x, top + value.h + 1)
					const line = x + scoreW + 5
					doc.setDrawColor(...ink).setLineWidth(0.35).line(line, y + 1, line, y + detail.h - 1)
				}
				description.draw(x + offset, y + (detail.h - description.h) / 2)
			}
		}
		const body = stack([text(data.eyebrow.toUpperCase(), w, 9.5, 'semibold'), heading, detail], 3)
		const h = Math.max(side, body.h)
		return { h, draw(x, y) {
			body.draw(x, y + (h - body.h) / 2)
			image('hero', x + INNER - side, y + (h - side) / 2, side)
		} }
	}

	function bullet(label: string, mark: number | 'dot'): Piece {
		const pad = mark === 'dot' ? 5 : 8
		const body = text(label, INNER - pad)
		return { h: Math.max(6, body.h), draw(x, y) {
			if (typeof mark === 'number') {
				box(x, y, 5.7, 5.7, accent, 2.85, 0.35)
				font(8, 'semibold')
				doc.text(String(mark), x + 2.85, y + 3.8, { align: 'center' })
			} else doc.setFillColor(...ink).circle(x + 1.3, y + 2.5, 0.78, 'F')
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
			const fg = ink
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
			box(x, y, INNER, h, item.correct ? resultFills.mint : resultFills.red, 3.5, 0.32)
			if (item.figure) image(item.n + 'figure', x + 4, y + (h - side) / 2, side)
			body.draw(x + 4 + offset, y + (h - body.h) / 2)
		} }
	}

	function section(block: ResultBlock): Section {
		switch (block.type) {
			case 'hero':
				return { fill: accent, items: [hero(block.data)] }
			case 'timing': {
				const { own, mean, note } = timingSummary(opts.durationSec, opts.stats)
				const items: Piece[] = []
				if (own) items.push(row('Ваше время', own, 12))
				if (mean) items.push(row('Среднее по SkillQuiz', mean, 12))
				items.push(text((own ? timerNote + ' ' : '') + note))
				for (const study of studies) items.push(text(study.label + '. ' + study.text, INNER, 9.5))
				items.push(text(studyNote, INNER, 9.5, 'regular', muted))
				return { title: block.data.title, icon: 'timer', items: [stack(items, 1.6)] }
			}
			case 'gauge':
				return { title: block.data.label, items: [block.data.scoreLabel
					? stack([gauge(block.data), text(block.data.scoreLabel, INNER, 9, 'regular', muted)])
					: gauge(block.data)] }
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
				return { title: block.data.title, items: block.data.paragraphs.map(p =>
					text(p, INNER, 10.5, 'regular', ink, {
						fill: accent, marks: highlightParts(result.quiz, clean(p)).filter(part => part.marked)
					})
				) }
			case 'list':
			case 'recommendations':
				return {
					title: block.data.title,
					icon: block.type === 'recommendations' && opts.art.recommendations ? 'recommendations' : undefined,
					items: block.data.items.map((s, i) => bullet(s, block.type === 'list' ? 'dot' : i + 1))
				}
			case 'strengths': {
				const w = 90
				const inner = w - 2 * PAD
				const side = (id: keyof typeof CARD_TITLES, rows: string[]) => {
					const size = 18
					const title = text(CARD_TITLES[id], inner - size - 4, 18, 'heading')
					const h = Math.max(size, title.h)
					const pieces: Piece[] = [{ h, draw(x, y) {
						title.draw(x, y + (h - title.h) / 2)
						image(id, x + inner - size, y + (h - size) / 2, size)
					} }]
					rows.forEach((label, i) => {
						if (i) pieces.push({ h: 0, draw(x, y) {
							doc.setDrawColor(...tint(ink, 0.3)).setLineWidth(0.2).line(x, y, x + inner, y)
						} })
						pieces.push(text(label, inner, 9.5))
					})
					return stack(pieces, 2.5)
				}
				const a = side('strengths', block.data.strengths)
				const b = side('growth', block.data.growth)
				const h = Math.max(a.h, b.h)
				const first = card({ fill: resultFills.mint, items: [] }, { ...a, h }, w)
				const second = card({ fill: resultFills.yellow, items: [] }, { ...b, h }, w)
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
				const items = rows.map(r => text((block.data.metrics.length > 1 ? r.label + '. ' : '') + formatDescription(r.text)))
				if (share) items.push(text(`Тип «${share.title}» встречается в ${share.value}% результатов`))
				items.push(text(formatDescription(note), INNER, 9.5, 'regular', muted))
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
				const size = usesWarningIcon(block.data) ? 10 : 5
				const inset = size + 3
				const lines = [text(note, INNER - inset, 9.5, 'regular', muted)]
				if (block.data.seekHelp) lines.push(text('Ваш результат говорит о том, что стоит поговорить с психологом или врачом. Если вам сейчас очень плохо или появились мысли о самоповреждении, звоните 112.', INNER - inset, 9.5, 'semibold'))
				const body = stack(lines)
				return { fill: white, items: [{
					h: Math.max(body.h, size), draw(x, y) { image('notice', x, y, size); body.draw(x + inset, y) }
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
