import type { ResultBlock } from './blocks'

export const reviewAnchor = (id: string) => `result-topic-${id}`

export function resultBlockId(block: ResultBlock, index: number) {
	return block.type === 'answerReview' && block.data.topic
		? reviewAnchor(block.data.topic.id)
		: `result-${block.type}-${index}`
}

/** Одна ссылка на начало разбора. Из диаграммы можно открыть конкретную тему. */
export function resultSections(blocks: ResultBlock[]) {
	const firstReview = blocks.findIndex(b => b.type === 'answerReview')
	return blocks.flatMap((block, i) => {
		const href = '#' + resultBlockId(block, i)
		switch (block.type) {
			case 'answerReview':
				return i === firstReview ? [{ href, label: 'Разбор ответов' }] : []
			case 'scaleChart':
				return block.data.focusId ? [{ href, label: 'По шкалам' }] : []
			case 'scaleDetails':
				return [{ href, label: 'По шкалам' }]
			case 'recommendations':
				return [{ href, label: 'Советы' }]
			case 'text':
				return [{ href, label: block.data.title }]
			default:
				return []
		}
	})
}
