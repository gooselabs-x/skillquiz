/**
 * Движок подсчёта. Чистые функции без React и браузера: одинаково работают
 * на сервере (страница результата, OG-картинка, PDF), в браузере (экран теста) и в юнит-тестах.
 *
 *   score*  — ответы → числа (баллы, проценты, уровень/тип)
 *   build*  — числа + описание теста → блоки по шаблону вида
 */

import type {
	AnswerReviewData,
	BlockOf,
	ComparisonData,
	QuizResult,
	ResultBlock
} from './blocks'
import { assemble, type SlotBuilders } from './assemble'
import { INDEX_GUIDE, TEMPLATES } from './templates'
import type {
	Answers,
	AnyQuiz,
	CalculatorQuiz,
	ScaleGuide,
	IndexQuiz,
	KnowledgeQuiz,
	LevelQuiz,
	OutcomeBand,
	PercentBand,
	PointsQuestion,
	ProfileQuiz,
	Range,
	ScaleDef,
	TypologyQuiz
} from './types'

/* ------------------------------------------------------------------ */
/* Общие помощники                                                      */
/* ------------------------------------------------------------------ */

export function formatNumber(value: number, digits = 0): string {
	return new Intl.NumberFormat('ru-RU', {
		minimumFractionDigits: 0,
		maximumFractionDigits: digits
	})
		.format(value)
		.replace(/ /g, ' ')
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

function toPercent(value: number, min: number, max: number): number {
	if (max <= min) return 0
	return clamp(((value - min) / (max - min)) * 100, 0, 100)
}

/** Отрезки по возрастанию; [from, to), последний включает правый край */
export function sortedRanges<K extends string, R extends Range>(
	bands: Record<K, R>
): Array<[K, R]> {
	return (Object.entries(bands) as Array<[K, R]>).sort((a, b) => a[1].from - b[1].from)
}

export function pickRange<K extends string, R extends Range>(
	bands: Record<K, R>,
	value: number
): [K, R] {
	const list = sortedRanges(bands)
	const last = list[list.length - 1]
	for (const entry of list) {
		const [, r] = entry
		if (value >= r.from && (value < r.to || (entry === last && value <= r.to))) {
			return entry
		}
	}
	// Значение вне покрытия возможно только при ошибке в описании теста;
	// проверка в юнит-тестах это ловит. Здесь прижимаем к краю.
	return value < list[0][1].from ? list[0] : last
}

function pickPercentBand(bands: PercentBand[], percent: number): PercentBand {
	const sorted = [...bands].sort((a, b) => a.from - b.from)
	const last = sorted[sorted.length - 1]
	for (const b of sorted) {
		if (percent >= b.from && (percent < b.to || (b === last && percent <= b.to))) return b
	}
	return percent < sorted[0].from ? sorted[0] : last
}

function assertAnswers(quiz: AnyQuiz, answers: Answers): void {
	if (answers.length !== quiz.questions.length) {
		throw new Error(
			`${quiz.slug}: ответов ${answers.length}, вопросов ${quiz.questions.length}`
		)
	}
	answers.forEach((a, i) => {
		const count = quiz.questions[i].options.length
		if (!Number.isInteger(a) || a < 0 || a >= count) {
			throw new Error(`${quiz.slug}: ответ ${a} на вопрос ${i + 1} вне 0…${count - 1}`)
		}
	})
}

const round = Math.round

/* ------------------------------------------------------------------ */
/* Подсчёт                                                              */
/* ------------------------------------------------------------------ */

export interface ScaleScore {
	id: string
	raw: number
	min: number
	max: number
	percent: number
}

/** Минимум и максимум, которые шкала может набрать за весь тест */
export function scaleBounds<S extends string>(
	questions: PointsQuestion<S>[],
	scale: S
): { min: number; max: number } {
	let min = 0
	let max = 0
	for (const q of questions) {
		const values = q.options.map(o => o.points[scale] ?? 0)
		min += Math.min(...values)
		max += Math.max(...values)
	}
	return { min, max }
}

function scoreScales<S extends string>(
	questions: PointsQuestion<S>[],
	scaleIds: S[],
	answers: Answers
): ScaleScore[] {
	return scaleIds.map(id => {
		let raw = 0
		questions.forEach((q, i) => {
			raw += q.options[answers[i]].points[id] ?? 0
		})
		const { min, max } = scaleBounds(questions, id)
		return { id, raw, min, max, percent: toPercent(raw, min, max) }
	})
}

export function scoreLevel(quiz: LevelQuiz, answers: Answers) {
	let score = 0
	let min = 0
	let max = 0
	quiz.questions.forEach((q, i) => {
		const values = q.options.map(o => o.score)
		score += q.options[answers[i]].score
		min += Math.min(...values)
		max += Math.max(...values)
	})
	const percent = toPercent(score, min, max)
	const [bandId, band] = pickRange(quiz.bands, percent)
	return { score: score - min, max: max - min, percent, bandId, band }
}

/** При округлении результат не должен перескочить порог следующего уровня. */
export function levelPercent(s: ReturnType<typeof scoreLevel>) {
	const rounded = round(s.percent)
	return rounded >= s.band.to && s.percent < s.band.to ? Math.round(s.percent * 10) / 10 : rounded
}

export function scoreIndex(quiz: IndexQuiz, answers: Answers) {
	const ids = Object.keys(quiz.scales)
	const scales = scoreScales(quiz.questions, ids, answers)
	const overall = scales.reduce((s, x) => s + x.percent, 0) / scales.length
	const [bandId, band] = pickRange(quiz.bands, overall)
	return { scales, overall, bandId, band }
}

export function scoreProfile(quiz: ProfileQuiz, answers: Answers) {
	const ids = Object.keys(quiz.scales)
	return { scales: scoreScales(quiz.questions, ids, answers) }
}

export function scoreTypology(quiz: TypologyQuiz, answers: Answers) {
	const totals: Record<string, number> = {}
	for (const id of quiz.tieOrder) totals[id] = 0
	quiz.questions.forEach((q, i) => {
		const points = q.options[answers[i]].points as Record<string, number | undefined>
		for (const [id, v] of Object.entries(points)) totals[id] += v ?? 0
	})
	const sum = Object.values(totals).reduce((a, b) => a + b, 0)
	const ranked = [...quiz.tieOrder]
		.map((id, order) => ({
			id,
			score: totals[id],
			percent: sum > 0 ? (totals[id] / sum) * 100 : 100 / quiz.tieOrder.length,
			order
		}))
		.sort((a, b) => b.score - a.score || a.order - b.order)
	return { ranked, primary: ranked[0], secondary: ranked[1] }
}

export function scoreKnowledge(quiz: KnowledgeQuiz, answers: Answers) {
	const perQuestion = quiz.questions.map((q, i) => answers[i] === q.correct)
	const correct = perQuestion.filter(Boolean).length
	const total = quiz.questions.length
	const percent = (correct / total) * 100
	const [bandId, band] = pickRange(quiz.bands, percent)
	const topics = Object.keys(quiz.topics).map(id => {
		const idx = quiz.questions.map((q, i) => (q.topic === id ? i : -1)).filter(i => i >= 0)
		const ok = idx.filter(i => perQuestion[i]).length
		return { id, correct: ok, total: idx.length, percent: idx.length ? (ok / idx.length) * 100 : 0 }
	})
	return { perQuestion, correct, total, percent, bandId, band, topics }
}

export function scoreCalculator(quiz: CalculatorQuiz, answers: Answers) {
	const vars: Record<string, number> = {}
	quiz.questions.forEach((q, i) => {
		vars[q.variable] = q.options[answers[i]].value
	})
	const value = clamp(quiz.metric.compute(vars), quiz.metric.min, quiz.metric.max)
	const [bandId, band] = pickRange(quiz.bands, value)
	return { vars, value, bandId, band }
}

/* ------------------------------------------------------------------ */
/* Метрики для сравнения                                              */
/* ------------------------------------------------------------------ */

export type Metrics = QuizResult['metrics']

export function computeMetrics(quiz: AnyQuiz, answers: Answers): Metrics {
	switch (quiz.kind) {
		case 'level': {
			const s = scoreLevel(quiz, answers)
			return { main: round(s.percent), scales: {}, type: null }
		}
		case 'index': {
			const s = scoreIndex(quiz, answers)
			return {
				main: round(s.overall),
				scales: Object.fromEntries(s.scales.map(x => [x.id, round(x.percent)])),
				type: null
			}
		}
		case 'profile': {
			const s = scoreProfile(quiz, answers)
			return {
				main: null,
				scales: Object.fromEntries(s.scales.map(x => [x.id, round(x.percent)])),
				type: null
			}
		}
		case 'typology': {
			const s = scoreTypology(quiz, answers)
			return {
				main: null,
				scales: Object.fromEntries(s.ranked.map(x => [x.id, round(x.percent)])),
				type: s.primary.id
			}
		}
		case 'knowledge': {
			const s = scoreKnowledge(quiz, answers)
			return {
				main: round(s.percent),
				scales: Object.fromEntries(s.topics.map(x => [x.id, round(x.percent)])),
				type: null
			}
		}
		case 'calculator': {
			const s = scoreCalculator(quiz, answers)
			return { main: s.value, scales: {}, type: null }
		}
	}
}

/** Доля значений строго меньше данного (плюс половина равных), 0–100 */
export function percentileOf(sorted: number[], value: number): number {
	if (sorted.length === 0) return 50
	let below = 0
	let equal = 0
	for (const v of sorted) {
		if (v < value) below++
		else if (v === value) equal++
	}
	return clamp(round(((below + equal / 2) / sorted.length) * 100), 1, 99)
}

/* ------------------------------------------------------------------ */
/* Сборка блоков                                                        */
/* ------------------------------------------------------------------ */

function gaugeSegments(
	ranges: Array<[string, OutcomeBand]>,
	activeId: string,
	toPct: (v: number) => number = v => v
) {
	return ranges.map(([id, b]) => ({
		label: b.title,
		from: round(toPct(b.from)),
		to: round(toPct(b.to)),
		tone: b.tone,
		active: id === activeId
	}))
}

/** Сколько шкал показывать в сильных сторонах и зонах роста */
function sideCount(n: number): number {
	return Math.max(1, Math.min(3, Math.floor(n / 2)))
}

/**
 * Самые сильные и самые слабые шкалы. «Сила» учитывает направление шкалы:
 * у шкал-симптомов (direction: 'higher-worse') сильнее низкое значение.
 */
function strongWeak(scales: ScaleScore[], defs?: Record<string, { direction?: 'higher-worse' }>) {
	const goodness = (s: ScaleScore) => (defs?.[s.id]?.direction === 'higher-worse' ? 100 - s.percent : s.percent)
	const sorted = [...scales].sort((a, b) => goodness(b) - goodness(a))
	const k = sideCount(scales.length)
	return { top: sorted.slice(0, k), bottom: sorted.slice(-k).reverse() }
}

function uniq(items: string[]): string[] {
	return [...new Set(items)]
}

function comparisonBlock(
	quiz: AnyQuiz,
	metrics: Array<{ key: string; label: string; value: number }>,
	type: { id: string; title: string } | null
): BlockOf<'comparison'> {
	const data: ComparisonData = { quiz: quiz.slug, quizTitle: quiz.title, kind: quiz.kind, metrics, type }
	return { type: 'comparison', data }
}

function scaleRows(scales: ScaleScore[], defs: Record<string, ScaleDef>) {
	return scales.map(s => {
		const def = defs[s.id]
		const band = pickPercentBand(def.bands, s.percent)
		return { id: s.id, label: def.label, percent: round(s.percent), level: band.label, text: band.text }
	})
}

function buildLevel(quiz: LevelQuiz, answers: Answers): ResultBlock[] {
	const s = scoreLevel(quiz, answers)
	const band = s.band
	const value = levelPercent(s)
	const label = `${formatNumber(value, 1)}%`
	const builders: SlotBuilders<(typeof TEMPLATES.level)[number]> = {
		hero: () => ({
			type: 'hero',
			data: {
				eyebrow: quiz.scale.label,
				title: band.title,
				value: label,
				valueCaption: 'от максимума шкалы',
				summary: band.summary,
				tone: band.tone
			}
		}),
		gauge: () => ({
			type: 'gauge',
			data: {
				label: quiz.scale.label,
				percent: value,
				valueLabel: label,
				scoreLabel: `${s.score} из ${s.max} баллов`,
				segments: gaugeSegments(sortedRanges(quiz.bands), s.bandId),
				lowLabel: quiz.scale.lowLabel,
				highLabel: quiz.scale.highLabel
			}
		}),
		comparison: () =>
			comparisonBlock(quiz, [{ key: 'main', label: quiz.scale.label, value: round(s.percent) }], null),
		description: () => ({ type: 'text', data: { title: 'Что это значит?', paragraphs: band.description } }),
		strengths: () => ({ type: 'strengths', data: { strengths: band.strengths, growth: band.growth } }),
		recommendations: () => ({
			type: 'recommendations',
			data: { title: 'Что делать дальше?', items: band.recommendations }
		}),
		disclaimer: () => ({
			type: 'disclaimer',
			data: { kind: quiz.disclaimer, seekHelp: band.seekHelp === true }
		})
	}
	return assemble(quiz, builders, s.bandId)
}

function buildScaleGuide(quiz: IndexQuiz, guide: ScaleGuide<string>, scales: ScaleScore[]) {
	const rows = scales.map(s => {
		const def = quiz.scales[s.id]
		const band = pickPercentBand(def.bands, s.percent)
		const low = band.from === 0
		const high = band.to === 100
		return {
			id: s.id,
			label: def.label,
			percent: round(s.percent),
			level: band.label,
			low,
			high,
			detail: {
				text: band.text,
				note: low ? def.strength : high ? def.growth : undefined,
				tip: low ? undefined : def.tips[0]
			}
		}
	})
	const max = Math.max(...rows.map(item => item.percent))
	const leaders = rows.filter(item => item.percent === max)
	const priority = rows.find(item => item.id === guide.priority && item.high)
	// При равенстве открываем первую шкалу, но не назначаем ей особую рекомендацию.
	const focus = priority ?? leaders[0]
	const suggest = priority || (leaders.length === 1 && !focus.low)
	let summary: string
	if (leaders.length === rows.length) {
		summary = `По всем шкалам одинаковый результат\u00a0(${max}%). Ни одна сторона не выделяется.`
	} else if (leaders.every(item => item.low)) {
		summary = `По всем шкалам баллы низкие. Максимум составил\u00a0${max}%.`
	} else if (leaders.length === 1) {
		summary = `Больше всего баллов вы набрали по шкале «${leaders[0].label}»\u00a0(${max}%).`
	} else if (leaders.length === 2) {
		summary = `По шкалам «${leaders[0].label}» и «${leaders[1].label}» вы набрали по\u00a0${max}%. Это ваши самые высокие баллы.`
	} else {
		summary = `Сразу по нескольким шкалам вы набрали по\u00a0${max}%. Это ваши самые высокие баллы.`
	}
	if (priority && priority.percent < max) {
		summary += ` Обратите внимание и на шкалу «${priority.label}»\u00a0(${priority.percent}%).`
	} else if (priority && leaders.length === 1) {
		summary += ' Общий балл учитывает и остальные шкалы, поэтому он может быть заметно ниже.'
	}
	return {
		items: rows.map(({ id, label, percent, level, detail }) => ({ id, label, percent, level, detail })),
		focusId: focus.id,
		summary,
		action: suggest ? quiz.scales[focus.id].tips[1] : undefined
	}
}

function buildIndex(quiz: IndexQuiz, answers: Answers): ResultBlock[] {
	const s = scoreIndex(quiz, answers)
	const band = s.band
	const guide = quiz.template?.pattern === 'guide' ? buildScaleGuide(quiz, quiz.template, s.scales) : undefined
	const common = {
		hero: () => ({
			type: 'hero',
			data: {
				eyebrow: quiz.indexLabel,
				title: band.title,
				value: `${round(s.overall)}%`,
				summary: guide?.summary ?? band.summary,
				tone: band.tone
			}
		}),
		gauge: () => ({
			type: 'gauge',
			data: {
				label: quiz.indexLabel,
				percent: round(s.overall),
				valueLabel: `${round(s.overall)} из 100`,
				segments: gaugeSegments(sortedRanges(quiz.bands), s.bandId),
				lowLabel: 'Ниже',
				highLabel: 'Выше'
			}
		}),
		comparison: () =>
			comparisonBlock(quiz, [{ key: 'main', label: quiz.indexLabel, value: round(s.overall) }], null),
		disclaimer: () => ({
			type: 'disclaimer',
			data: { kind: quiz.disclaimer, seekHelp: band.seekHelp === true }
		})
	} satisfies SlotBuilders<'hero' | 'gauge' | 'comparison' | 'disclaimer'>
	if (guide && quiz.template?.pattern === 'guide') {
		const { title } = quiz.template
		const builders: SlotBuilders<(typeof INDEX_GUIDE)[number]> = {
			...common,
			scaleChart: () => ({
				type: 'scaleChart',
				data: { title, focusId: guide.focusId, items: guide.items }
			}),
			description: () => ({
				type: 'text',
				data: { title: 'Как понимать общий балл?', paragraphs: [band.summary, ...band.description] }
			}),
			recommendations: () => ({
				type: 'recommendations',
				data: {
					title: 'Что можно попробовать?',
					items: guide.action ? [guide.action, ...band.recommendations] : band.recommendations
				}
			})
		}
		return assemble(quiz, builders, s.bandId)
	}
	const rows = scaleRows(s.scales, quiz.scales)
	const { top, bottom } = strongWeak(s.scales, quiz.scales)
	const builders: SlotBuilders<(typeof TEMPLATES.index)[number]> = {
		...common,
		scaleChart: () => ({
			type: 'scaleChart',
			data: {
				title: 'Составляющие',
				items: rows.map(({ id, label, percent, level }) => ({ id, label, percent, level }))
			}
		}),
		description: () => ({ type: 'text', data: { title: 'Что это значит?', paragraphs: band.description } }),
		scaleDetails: () => ({ type: 'scaleDetails', data: { title: 'Разбор по шкалам', items: rows } }),
		strengths: () => ({
			type: 'strengths',
			data: {
				strengths: top.map(x => quiz.scales[x.id].strength),
				growth: bottom.map(x => quiz.scales[x.id].growth)
			}
		}),
		recommendations: () => ({
			type: 'recommendations',
			data: {
				title: 'Что делать дальше?',
				items: uniq([...band.recommendations, ...bottom.flatMap(x => quiz.scales[x.id].tips)])
			}
		})
	}
	return assemble(quiz, builders, s.bandId)
}

function buildProfile(quiz: ProfileQuiz, answers: Answers): ResultBlock[] {
	const s = scoreProfile(quiz, answers)
	const rows = scaleRows(s.scales, quiz.scales)
	const { top, bottom } = strongWeak(s.scales, quiz.scales)
	const leaders = [...rows].sort((a, b) => b.percent - a.percent)
	const personality = quiz.slug === 'personality-type'
	const even = personality && leaders[0].percent === leaders[leaders.length - 1].percent
	const strengths = top.filter(x => !personality || x.percent >= 65)
	const growth = bottom.filter(x => !personality || x.percent < 35)
	const rankedSummary = even
		? `У всех пяти черт одинаковый результат: ${leaders[0].percent}%.`
		: `Наибольший балл: ${leaders.filter(l => l.percent === leaders[0].percent)
			.map(l => `${l.label.toLowerCase()} (${l.percent}%)`).join(', ')}.`
	const interactive = quiz.template?.interactiveScales
	const builders: SlotBuilders<(typeof TEMPLATES.profile)[number]> = {
		hero: () => ({
			type: 'hero',
			data: {
				eyebrow: 'Ваш результат',
				title: quiz.profileLabel,
				value: null,
				summary: personality ? `${quiz.profileSummary} ${rankedSummary}`
					: `${quiz.profileSummary} Ярче всего выражены: ${leaders.slice(0, 2)
						.map(l => `${l.label.toLowerCase()} (${l.percent}%)`).join(' и ')}.`,
				tone: 'neutral'
			}
		}),
		scaleChart: () => ({
			type: 'scaleChart',
			data: {
				title: 'Профиль по шкалам',
				...(interactive && { focusId: leaders[0].id }),
				items: rows.map(({ text, ...item }) => interactive ? { ...item, detail: { text } } : item)
			}
		}),
		comparison: () =>
			comparisonBlock(
				quiz,
				rows.map(r => ({ key: r.id, label: r.label, value: r.percent })),
				null
			),
		scaleDetails: () => ({ type: 'scaleDetails', data: { title: 'Разбор по шкалам', items: rows } }),
		strengths: () => ({
			type: 'strengths',
			data: {
				strengths: strengths.length ? strengths.map(x => quiz.scales[x.id].strength)
					: ['Ни одна черта не попала в высокий диапазон. Прочитайте расшифровки отдельных шкал.'],
				growth: growth.length ? growth.map(x => quiz.scales[x.id].growth)
					: ['Ни одна черта не попала в низкий диапазон. Выбирайте, что развивать, исходя из своих целей.']
			}
		}),
		recommendations: () => ({
			type: 'recommendations',
			data: { title: 'Что делать дальше?', items: growth.length ? uniq(growth.flatMap(x => quiz.scales[x.id].tips))
				: ['Выберите одну шкалу, которая важна для вашей текущей цели, и сопоставьте её описание с недавним примером из жизни.'] }
		}),
		disclaimer: () => ({ type: 'disclaimer', data: { kind: quiz.disclaimer, seekHelp: false } })
	}
	const blocks = assemble(quiz, builders, top[0].id)
	if (personality && (!strengths.length || leaders[0].percent === leaders[1].percent)) {
		return blocks.filter(b => b.type !== 'list' || b.data.title !== 'Где пригодится ваша самая сильная черта?')
	}
	return blocks
}

export function typologyHero(quiz: TypologyQuiz, score: ReturnType<typeof scoreTypology>) {
	const type = quiz.types[score.primary.id]
	const tied = quiz.slug === 'temperament' && score.primary.score === score.secondary.score
	return {
		tied,
		hero: {
			eyebrow: quiz.typeLabel,
			title: tied ? 'Смешанный темперамент' : type.title,
			value: null,
			summary: tied ? 'Несколько типов набрали одинаковый наибольший балл.' : type.tagline,
			tone: 'neutral' as const
		}
	}
}

function buildTypology(quiz: TypologyQuiz, answers: Answers): ResultBlock[] {
	const s = scoreTypology(quiz, answers)
	const type = quiz.types[s.primary.id]
	const second = quiz.types[s.secondary.id]
	const temperament = quiz.slug === 'temperament'
	const { tied, hero } = typologyHero(quiz, s)
	const builders: SlotBuilders<(typeof TEMPLATES.typology)[number]> = {
		hero: () => ({ type: 'hero', data: hero }),
		typeChart: () => ({
			type: 'scaleChart',
			data: {
				title: 'Как распределились ответы?',
				items: s.ranked.map(r => ({
					id: r.id,
					label: quiz.types[r.id].title,
					percent: round(r.percent),
					...(r.score === s.primary.score && (tied || r.id === s.primary.id) && { level: tied ? 'Наибольший балл' : 'Ваш тип' })
				}))
			}
		}),
		comparison: () => comparisonBlock(quiz, [], { id: s.primary.id, title: type.title }),
		description: () => ({ type: 'text', data: { title: `${type.title}: какой это тип?`, paragraphs: type.description } }),
		traits: () => ({ type: 'list', data: { title: 'Характерные черты', items: type.traits } }),
		strengths: () => ({ type: 'strengths', data: { strengths: type.strengths, growth: type.growth } }),
		secondary: () => ({
			type: 'secondary',
			data: {
				title: 'Второй по выраженности тип',
				typeTitle: second.title,
				text: second.secondary,
				percent: round(s.secondary.percent)
			}
		}),
		recommendations: () => ({
			type: 'recommendations',
			data: { title: 'Рекомендации', items: type.recommendations }
		}),
		disclaimer: () => ({ type: 'disclaimer', data: { kind: quiz.disclaimer, seekHelp: type.seekHelp === true } })
	}
	const blocks = assemble(quiz, builders, s.primary.id)
	if (tied) {
		return blocks.flatMap((block): ResultBlock[] => {
			if (block.type === 'text') return [{
				type: 'text',
				data: {
					title: 'Как читать результат?',
					paragraphs: ['Сравните доли ответов на диаграмме. Одинаковый балл означает, что в этом тесте ответы одинаково часто совпали с признаками нескольких типов.']
				}
			}]
			return block.type === 'hero' || block.type === 'scaleChart' || block.type === 'disclaimer' ? [block] : []
		})
	}
	if (temperament && (s.secondary.score === 0 || s.secondary.score === s.ranked[2].score)) {
		return blocks.filter(b => b.type !== 'secondary')
	}
	return blocks
}

function buildKnowledge(quiz: KnowledgeQuiz, answers: Answers): ResultBlock[] {
	const s = scoreKnowledge(quiz, answers)
	const band = s.band
	const topicScales: ScaleScore[] = s.topics.map(t => ({
		id: t.id,
		raw: t.correct,
		min: 0,
		max: t.total,
		percent: t.percent
	}))
	const { top, bottom } = strongWeak(topicScales)
	const iq = quiz.slug === 'iq'
	const review: AnswerReviewData = {
		correctCount: s.correct,
		total: s.total,
		items: quiz.questions.map((q, i) => ({
			n: i + 1,
			question: q.text,
			yourAnswer: q.options[answers[i]],
			correctAnswer: q.options[q.correct],
			correct: s.perQuestion[i],
			explanation: q.explanation,
			...(q.figure && { figure: q.figure }),
			...(q.optionFigures && {
				yourFigure: q.optionFigures[answers[i]],
				correctFigure: q.optionFigures[q.correct]
			})
		}))
	}
	const builders: SlotBuilders<(typeof TEMPLATES.knowledge)[number]> = {
		timing: () => ({ type: 'timing', data: { title: 'Время прохождения' } }),
		hero: () => ({
			type: 'hero',
			data: {
				eyebrow: 'Правильных ответов',
				title: band.title,
				value: `${s.correct} из ${s.total}`,
				summary: band.summary,
				tone: band.tone
			}
		}),
		gauge: () => ({
			type: 'gauge',
			data: {
				label: 'Доля верных ответов',
				percent: round(s.percent),
				valueLabel: `${round(s.percent)}% верных`,
				segments: gaugeSegments(sortedRanges(quiz.bands), s.bandId),
				lowLabel: '0%',
				highLabel: '100%'
			}
		}),
		description: () => ({ type: 'text', data: { title: 'Что это значит?', paragraphs: band.description } }),
		comparison: () => comparisonBlock(quiz, [{ key: 'main', label: 'Верные ответы', value: round(s.percent) }], null),
		topics: () => ({
			type: 'scaleChart',
			data: {
				title: 'Результат по темам',
				items: s.topics.map(t => ({
					id: t.id,
					label: quiz.topics[t.id].label,
					percent: round(t.percent),
					level: `${t.correct} из ${t.total}`
				}))
			}
		}),
		strengths: () => ({
			type: 'strengths',
			data: {
				strengths: iq && s.correct === 0
					? ['В этой попытке нет верных ответов. Разборы показывают ход решения.']
					: top.filter(x => !iq || x.raw > 0).map(x => quiz.topics[x.id].strength),
				growth: iq && s.correct === s.total
					? ['Все задания решены верно. Можно попробовать задачи посложнее.']
					: bottom.filter(x => !iq || x.percent < 100).map(x => quiz.topics[x.id].growth)
			}
		}),
		recommendations: () => ({
			type: 'recommendations',
			data: { title: 'Что почитать и потренировать?', items: band.recommendations }
		}),
		answerReview: () => ({ type: 'answerReview', data: review })
	}
	return assemble(quiz, builders, s.bandId)
}

export function calculatorHero(quiz: CalculatorQuiz, score: ReturnType<typeof scoreCalculator>) {
	const { band, value } = score
	const m = quiz.metric
	const rounded = Number(value.toFixed(m.digits))
	const prefix = quiz.slug === 'financial-cushion' && rounded > value &&
		(rounded >= band.to || rounded === m.max) ? '< ' : ''
	const capped = quiz.slug === 'financial-cushion' && value === m.max
	return {
		eyebrow: m.label,
		title: capped ? 'Предел расчёта' : band.title,
		value: `${prefix}${formatNumber(value, m.digits)} ${m.unit}`.trim(),
		summary: capped
			? `Расчёт достиг предела в ${m.max} месяцев. Проверьте доступный запас и ежемесячные траты в расшифровке.`
			: band.summary,
		tone: band.tone
	}
}

function buildCalculator(quiz: CalculatorQuiz, answers: Answers): ResultBlock[] {
	const s = scoreCalculator(quiz, answers)
	const band = s.band
	const m = quiz.metric
	const hero = calculatorHero(quiz, s)
	const pct = (v: number) => toPercent(v, m.min, m.max)
	const builders: SlotBuilders<(typeof TEMPLATES.calculator)[number]> = {
		hero: () => ({ type: 'hero', data: hero }),
		breakdown: () => ({
			type: 'breakdown',
			data: {
				title: 'Из чего складывается результат?',
				items: quiz.breakdown.map(p => ({
					label: p.label,
					value: `${formatNumber(p.compute(s.vars as Record<string, number>), 1)} ${p.unit}`.trim()
				}))
			}
		}),
		gauge: () => ({
			type: 'gauge',
			data: {
				label: m.label,
				percent: round(pct(s.value)),
				valueLabel: hero.value,
				segments: gaugeSegments(sortedRanges(quiz.bands), s.bandId, pct),
				lowLabel: `${formatNumber(m.min, m.digits)} ${m.unit}`.trim(),
				highLabel: `${formatNumber(m.max, m.digits)} ${m.unit}`.trim()
			}
		}),
		comparison: () => comparisonBlock(quiz, [{ key: 'main', label: m.label, value: s.value }], null),
		description: () => ({ type: 'text', data: { title: 'Что это значит?', paragraphs: band.description } }),
		recommendations: () => ({
			type: 'recommendations',
			data: { title: 'Что делать дальше?', items: band.recommendations }
		}),
		disclaimer: () => ({
			type: 'disclaimer',
			data: { kind: quiz.disclaimer, seekHelp: band.seekHelp === true }
		})
	}
	return assemble(quiz, builders, s.bandId)
}

/* ------------------------------------------------------------------ */

export function buildResult(quiz: AnyQuiz, answers: Answers): QuizResult {
	assertAnswers(quiz, answers)
	let blocks: ResultBlock[]
	switch (quiz.kind) {
		case 'level':
			blocks = buildLevel(quiz, answers)
			break
		case 'index':
			blocks = buildIndex(quiz, answers)
			break
		case 'profile':
			blocks = buildProfile(quiz, answers)
			break
		case 'typology':
			blocks = buildTypology(quiz, answers)
			break
		case 'knowledge':
			blocks = buildKnowledge(quiz, answers)
			break
		case 'calculator':
			blocks = buildCalculator(quiz, answers)
			break
	}
	return { quiz: quiz.slug, category: quiz.category, kind: quiz.kind, title: quiz.title, blocks, metrics: computeMetrics(quiz, answers) }
}

/** Короткая сводка для OG-картинки и заголовка страницы результата */
export function resultHeadline(result: QuizResult): { eyebrow: string; title: string; value: string | null } {
	const hero = result.blocks.find(b => b.type === 'hero')
	if (!hero || hero.type !== 'hero') throw new Error(`${result.quiz}: в результате нет итога`)
	return { eyebrow: hero.data.eyebrow, title: hero.data.title, value: hero.data.value }
}
