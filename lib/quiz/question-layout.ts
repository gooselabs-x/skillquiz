import { AGREE_4, AGREE_5 } from './define'
import type { QuestionContent } from './types'

/** Эмоции обозначают степень согласия, а не количество баллов за ответ. */
export function answerLayout(
	question: QuestionContent
): NonNullable<QuestionContent['answerLayout']> {
	if (question.answerLayout) return question.answerLayout
	if (question.optionFigures) return 'image'
	const { options } = question
	if (
		[AGREE_4, AGREE_5].some(
			scale =>
				options.length === scale.length &&
				scale.every((label, index) => label === options[index])
		)
	)
		return 'faces'
	return options.every(label => label.length <= 24) ? 'chips' : 'list'
}
