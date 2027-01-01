import { AGREE_4, ANSWER_SCALES, FREQUENCY_4, FREQUENCY_5 } from './define'
import type { QuestionContent } from './types'

const scales = [
	AGREE_4,
	...Object.values(ANSWER_SCALES),
	FREQUENCY_4,
	FREQUENCY_5,
	['Никогда', 'Редко', 'Иногда', 'Часто', 'Постоянно']
]

/** Сравниваем подписи в обоих направлениях. Баллы не определяют порядок. */
export function isStandardScale(options: string[]) {
	return scales.some(
		scale =>
			options.length === scale.length &&
			(scale.every((label, i) => label === options[i]) ||
				scale.every((label, i) => label === options[options.length - 1 - i]))
	)
}

export function answerLayout(
	question: QuestionContent
): NonNullable<QuestionContent['answerLayout']> {
	if (question.answerLayout) return question.answerLayout
	if (question.optionFigures) return 'image'
	if (isStandardScale(question.options)) return 'slider'
	return question.options.every(label => label.length <= 24) ? 'chips' : 'list'
}
