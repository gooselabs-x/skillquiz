/**
 * Шаблоны результата по видам: упорядоченный список слотов. Слот — место в
 * результате; какой блок и с какими данными в нём окажется, решает строитель
 * слота в lib/quiz/engine.ts. Тест может убрать слот из списка разрешённых
 * (template.omit) или добавить блок-список (template.add), см. types.ts.
 */

import type {
	AnyQuiz,
	ChartView,
	CalculatorSlot,
	IndexSlot,
	KnowledgeSlot,
	LevelSlot,
	ProfileSlot,
	QuizKind,
	TypologySlot
} from './types'

/** Проверка на этапе компиляции: в шаблоне перечислены все слоты вида */
type Exhaustive<All extends string, Listed extends readonly string[]> =
	Exclude<All, Listed[number]> extends never ? Listed : never

const level = [
	'hero',
	'description',
	'strengths',
	'recommendations',
	'gauge',
	'comparison',
	'disclaimer'
] as const
const index = [
	'hero',
	'scaleChart',
	'description',
	'scaleDetails',
	'strengths',
	'recommendations',
	'gauge',
	'comparison',
	'disclaimer'
] as const
// В подробном разборе интерпретации и советы по шкалам встроены в диаграмму.
export const INDEX_GUIDE = [
	'hero',
	'scaleChart',
	'recommendations',
	'description',
	'gauge',
	'comparison',
	'disclaimer'
] as const satisfies readonly IndexSlot[]

const profile = [
	'hero',
	'scaleChart',
	'scaleDetails',
	'strengths',
	'recommendations',
	'comparison',
	'disclaimer'
] as const
const typology = [
	'hero',
	'typeChart',
	'description',
	'traits',
	'strengths',
	'secondary',
	'recommendations',
	'comparison',
	'disclaimer'
] as const
const knowledge = [
	'hero',
	'timing',
	'description',
	'topics',
	'strengths',
	'recommendations',
	'gauge',
	'comparison',
	'answerReview'
] as const
const calculator = [
	'hero',
	'breakdown',
	'description',
	'recommendations',
	'gauge',
	'comparison',
	'disclaimer'
] as const

export const TEMPLATES: {
	level: Exhaustive<LevelSlot, typeof level>
	index: Exhaustive<IndexSlot, typeof index>
	profile: Exhaustive<ProfileSlot, typeof profile>
	typology: Exhaustive<TypologySlot, typeof typology>
	knowledge: Exhaustive<KnowledgeSlot, typeof knowledge>
	calculator: Exhaustive<CalculatorSlot, typeof calculator>
} = { level, index, profile, typology, knowledge, calculator }

/** Человекочитаемые названия слотов для документации и ошибок проверки */
export const SLOT_TITLES: Record<string, string> = {
	hero: 'Итог',
	timing: 'Время прохождения',
	gauge: 'Шкала с отметкой',
	scaleChart: 'Диаграмма шкал',
	typeChart: 'Диаграмма типов',
	topics: 'Результат по темам',
	comparison: 'Сравнение с другими',
	description: 'Описание',
	scaleDetails: 'Разбор по шкалам',
	traits: 'Характерные черты',
	strengths: 'Сильные стороны и зоны роста',
	secondary: 'Второй тип',
	recommendations: 'Рекомендации',
	answerReview: 'Разбор ответов',
	breakdown: 'Из чего складывается',
	disclaimer: 'Оговорка'
}

export type AnyTemplate = (typeof TEMPLATES)[QuizKind]

/** Один способ подсчёта допускает разные сценарии чтения. */
export const RESULT_PATTERNS = {
	...TEMPLATES,
	guide: INDEX_GUIDE,
	byTopic: [
		'hero', 'timing', 'topics', 'description', 'strengths',
		'recommendations', 'gauge', 'comparison', 'answerReview'
	] as const satisfies readonly KnowledgeSlot[]
}

export type ResultPattern = keyof typeof RESULT_PATTERNS
export type ResultSlot = AnyTemplate[number]

export function resultPattern(quiz: AnyQuiz): ResultPattern {
	switch (quiz.kind) {
		case 'knowledge':
			return quiz.template?.pattern ??
				(quiz.questions.some(q => q.figure || q.optionFigures) ? 'byTopic' : 'knowledge')
		case 'index':
			return quiz.template?.pattern ?? 'index'
		default:
			return quiz.kind
	}
}

/** План зависит только от описания теста. Числа и строки подставляются при прохождении. */
export interface ResultPlan {
	pattern: ResultPattern
	slots: readonly ResultSlot[]
	charts: { view: ChartView; title?: string; keys?: string[] }[]
}

function chartPlan(quiz: AnyQuiz, slots: readonly ResultSlot[]): ResultPlan['charts'] {
	const config = quiz.template
	const groups = config && 'charts' in config ? config.charts : undefined
	if (!slots.some(slot => slot === 'scaleChart' || slot === 'topics' || slot === 'typeChart')) {
		if (groups) throw new Error('нельзя задать charts для исключённой диаграммы')
		return []
	}

	if (quiz.kind === 'profile' && quiz.template?.interactiveScales) {
		if (groups || Object.keys(quiz.scales).length < 3)
			throw new Error('Для интерактивного профиля нужны минимум три шкалы без деления на группы')
		return [{ view: 'radar' }]
	}
	if (!groups) {
		const scales = quiz.kind === 'index' || quiz.kind === 'profile' ? quiz.scales : undefined
		if (quiz.kind === 'index' && quiz.template?.pattern === 'guide') return [{ view: 'radar' }]
		return [{ view: scales && Object.keys(scales).length >= 5 ? 'radar-bars' : 'bars' }]
	}
	const source = quiz.kind === 'knowledge' ? quiz.topics :
		quiz.kind === 'typology' ? quiz.types : 'scales' in quiz ? quiz.scales : {}
	const remaining = new Set(Object.keys(source))
	for (const { view, keys } of groups) {
		if (view !== 'bars' && keys.length < 3) throw new Error('для радара нужны хотя бы три оси')
		for (const key of keys) {
			if (!remaining.delete(key)) throw new Error(`неизвестный или повторный ключ диаграммы «${key}»`)
		}
	}
	if (remaining.size) throw new Error(`не распределены по диаграммам: ${[...remaining].join(', ')}`)
	return groups
}

export function resolveResultPlan(quiz: AnyQuiz): ResultPlan {
	const pattern = resultPattern(quiz)
	const omitted = new Set<ResultSlot>(quiz.template?.omit)
	if (quiz.kind === 'profile' && quiz.template?.interactiveScales) omitted.add('scaleDetails')
	if (quiz.kind === 'knowledge' && !quiz.timing) omitted.add('timing')
	const base: readonly ResultSlot[] = RESULT_PATTERNS[pattern]
	const needed = base.filter(slot => !omitted.has(slot))
	const slots: readonly ResultSlot[] = quiz.template?.order ?? needed
	if (slots[0] !== 'hero' || slots.length !== needed.length || needed.some(slot => !slots.includes(slot)))
		throw new Error('первым идёт hero, все оставшиеся блоки нужно указать ровно один раз')
	for (const extra of quiz.template?.add ?? []) {
		if (!slots.includes(extra.after)) throw new Error(`список «${extra.title}» привязан к отсутствующему блоку`)
	}
	return { pattern, slots, charts: chartPlan(quiz, slots) }
}
