/**
 * Конструкторы описаний тестов. Ничего не делают во время выполнения, нужны
 * для вывода типов: идентификаторы шкал, типов и уровней выводятся из
 * литерала, и TypeScript проверяет, что баллы начислены существующим шкалам,
 * а у каждой шкалы, типа и уровня есть описание.
 *
 *   export default defineTypologyQuiz({ kind: 'typology', ... })
 */

import type {
	CalculatorQuiz,
	IndexQuiz,
	KnowledgeQuiz,
	LevelQuestion,
	LevelQuiz,
	PointsQuestion,
	ProfileQuiz,
	TypologyQuiz
} from './types'

export function defineLevelQuiz<const B extends string>(quiz: LevelQuiz<B>): LevelQuiz<B> {
	return quiz
}

export function defineIndexQuiz<const S extends string, const B extends string>(
	quiz: IndexQuiz<S, B>
): IndexQuiz<S, B> {
	return quiz
}

export function defineProfileQuiz<const S extends string>(
	quiz: ProfileQuiz<S>
): ProfileQuiz<S> {
	return quiz
}

export function defineTypologyQuiz<const T extends string>(
	quiz: TypologyQuiz<T>
): TypologyQuiz<T> {
	return quiz
}

export function defineKnowledgeQuiz<const Tp extends string, const B extends string>(
	quiz: KnowledgeQuiz<Tp, B>
): KnowledgeQuiz<Tp, B> {
	return quiz
}

export function defineCalculatorQuiz<const V extends string, const B extends string>(
	quiz: CalculatorQuiz<V, B>
): CalculatorQuiz<V, B> {
	return quiz
}

/* ------------------------------------------------------------------ */
/* Шкалы Лайкерта                                                      */
/* ------------------------------------------------------------------ */

/** Согласие с утверждением, от «совсем не про меня» до «точно про меня» */
export const AGREE_5 = [
	'Совсем не согласен',
	'Скорее не согласен',
	'Отчасти',
	'Скорее согласен',
	'Полностью согласен'
] as const

export const AGREE_4 = [AGREE_5[0], AGREE_5[1], AGREE_5[3], AGREE_5[4]] as const

/** Частота */
export const FREQUENCY_5 = ['Никогда', 'Редко', 'Иногда', 'Часто', 'Почти всегда'] as const

export const FREQUENCY_4 = ['Никогда', 'Иногда', 'Часто', 'Почти всегда'] as const

/** Готовые шкалы для новых вопросов. Старые наборы с «Почти всегда» сохраняют свои подписи. */
export const ANSWER_SCALES = {
	frequency: ['Никогда', 'Редко', 'Иногда', 'Часто', 'Всегда'],
	duration: ['Меньше 15 минут', '15–29 минут', '30–59 минут', '60–119 минут', '2 часа и больше'],
	agreement: AGREE_5,
	intensity: ['Совсем нет', 'Слабо', 'Умеренно', 'Сильно', 'Очень сильно'],
	count: ['Ни разу', 'Один раз', 'Два раза', 'Три раза', 'Четыре раза и больше']
} as const

export type AnswerScale = keyof typeof ANSWER_SCALES
type LikertOptions = { reverse?: boolean } & (
	| { preset?: AnswerScale; labels?: never }
	| { labels: readonly string[]; preset?: never }
)

function scaleLabels(options: LikertOptions) {
	return options.labels ?? ANSWER_SCALES[options.preset ?? 'agreement']
}

/**
 * Вопрос-утверждение для многошкальных тестов: варианты дают шкале
 * 0…n−1 баллов, при reverse — наоборот.
 */
export function likert<S extends string>(
	scale: S,
	text: string,
	options: LikertOptions = {}
): PointsQuestion<S> {
	const labels = scaleLabels(options)
	const last = labels.length - 1
	return {
		text,
		answerLayout: labels.length >= 3 ? 'slider' : undefined,
		options: labels.map((label, i) => ({
			text: label,
			points: { [scale]: options.reverse ? last - i : i } as Partial<Record<S, number>>
		}))
	}
}

/** То же для одношкальных тестов (level) */
export function likertLevel(
	text: string,
	options: LikertOptions = {}
): LevelQuestion {
	const labels = scaleLabels(options)
	const last = labels.length - 1
	return {
		text,
		answerLayout: labels.length >= 3 ? 'slider' : undefined,
		options: labels.map((label, i) => ({
			text: label,
			score: options.reverse ? last - i : i
		}))
	}
}
