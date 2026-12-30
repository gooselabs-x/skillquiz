import type { AnyQuiz } from './types'
import {
	formatNumber,
	scoreCalculator,
	scoreIndex,
	scoreKnowledge,
	scoreLevel,
	scoreProfile,
	scoreTypology,
	sortedRanges
} from './engine'

interface ExampleRow {
	label: string
	value: string
	percent: number
	detail: string
}

export function exampleAnswers(q: AnyQuiz) {
	// Воспроизводимый набор ответов, без истории пользователя и статистики.
	let seed = Array.from(q.slug).reduce(
		(s, c) => (s * 31 + c.charCodeAt(0)) | 0,
		1
	)
	return q.slug === 'financial-cushion'
		? [2, 0, 1, 3, 0, 0, 0, 1, 1, 1]
		: q.questions.map((question, i) => {
				if ('correct' in question && i % 5 < 3) return question.correct
				seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
				return Math.floor((seed / 2 ** 32) * question.options.length)
			})
}

export function quizExample(q: AnyQuiz) {
	const answers = exampleAnswers(q)
	const row = (
		label: string,
		percent: number,
		detail: string,
		value = Math.round(percent) + '%'
	): ExampleRow => ({ label, percent: Math.round(percent), detail, value })
	function describe() {
		switch (q.kind) {
			case 'index':
			case 'profile': {
				const score =
					q.kind === 'index'
						? scoreIndex(q, answers)
						: { ...scoreProfile(q, answers), overall: undefined }
				const rows = score.scales.map(s =>
					row(q.scales[s.id].label, s.percent, q.scales[s.id].description)
				)
				const caption =
					score.overall !== undefined
						? `Общий результат — ${Math.round(score.overall)}%. Каждая строка показывает долю баллов по отдельной шкале.`
						: 'У каждой черты своя шкала от 0 до 100%. Складывать значения между собой не нужно.'
				return {
					rows,
					caption,
					headers: ['Шкала', 'Результат', 'Что измеряет']
				}
			}
			case 'typology': {
				const { ranked } = scoreTypology(q, answers)
				const rows = ranked.map(s =>
					row(q.types[s.id].title, s.percent, q.types[s.id].tagline)
				)
				return {
					rows,
					caption:
						'Доли показывают, как баллы распределились между типами. Из-за округления сумма может немного отличаться от 100%.',
					headers: ['Тип', 'Доля', 'Как проявляется']
				}
			}
			case 'knowledge': {
				const { topics, correct, total } = scoreKnowledge(q, answers)
				const rows = topics.map(t =>
					row(q.topics[t.id].label, t.percent, `${t.correct} из ${t.total}`)
				)
				return {
					rows,
					caption: `Верных ответов — ${correct} из ${total}. В таблице можно сравнить доли правильных ответов по темам.`,
					headers: ['Тема', 'Доля', 'Верных ответов']
				}
			}
			case 'level': {
				const { score, max, percent, band } = scoreLevel(q, answers)
				const rows = [
					row(q.scale.label, percent, band.title, `${score} из ${max}`)
				]
				const ranges = sortedRanges(q.bands).map(([, b], i, all) => [
					b.title,
					`${Math.ceil((b.from * max) / 100)}–${i === all.length - 1 ? max : Math.ceil((b.to * max) / 100) - 1}`,
					b.summary
				])
				return {
					rows,
					caption: `${score} из ${max} баллов. ${band.title}.`,
					headers: ['Результат', 'Баллы', 'Что означает'],
					ranges
				}
			}
			case 'calculator': {
				const { value, vars } = scoreCalculator(q, answers)
				const m = q.metric
				const duration = formatNumber(value, m.digits) + ' ' + m.unit
				const rows = [
					row(m.label, (100 * (value - m.min)) / (m.max - m.min), '', duration)
				]
				const ranges = q.breakdown.map(p => [
					p.label,
					formatNumber(p.compute(vars), 1),
					p.unit
				])
				return {
					rows,
					caption: `Срок в этом примере — ${duration} Верхняя граница шкалы — ${m.max} ${m.unit}`,
					headers: ['Показатель', 'Значение', 'Единица'],
					ranges
				}
			}
		}
	}
	const { rows, caption, headers, ranges } = describe()
	const highlights = [...rows].sort((a, b) => b.percent - a.percent).slice(0, 2)
	const alt = `${q.title}. Фрагменты примера результата. ${highlights.map(r => r.label + ' — ' + r.value).join(', ')}`
	return {
		rows,
		caption,
		headers,
		alt,
		table: ranges ?? rows.map(r => [r.label, r.value, r.detail]),
		src: `/images/tests/${q.slug}.webp`,
		width: 1040,
		height: 585
	}
}
