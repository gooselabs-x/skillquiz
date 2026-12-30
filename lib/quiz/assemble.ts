import type { AnswerReviewData, BlockOf, BlockType, ResultBlock, ScaleChartData } from './blocks'
import { resolveResultPlan, type ResultPlan, type ResultSlot } from './templates'
import type { AnyQuiz, KnowledgeQuiz } from './types'

type ChartSource = Omit<ScaleChartData, 'chart'>
type SlotData<S extends ResultSlot> =
	S extends 'scaleChart' | 'typeChart' | 'topics' ? { type: 'scaleChart'; data: ChartSource } :
	S extends 'description' ? BlockOf<'text'> :
	S extends 'traits' ? BlockOf<'list'> :
	S extends BlockType ? BlockOf<S> : never

export type SlotBuilders<Slot extends ResultSlot> = { [S in Slot]: () => SlotData<S> }

function charts(data: ChartSource, plan: ResultPlan): ResultBlock[] {
	const byId = new Map(data.items.map(item => [item.id, item]))
	return plan.charts.map(group => {
		const rows = group.keys ? group.keys.map(key => {
			const item = byId.get(key)
			if (!item) throw new Error(`Нет значения для шкалы «${key}»`)
			return item
		}) : data.items
		const items = plan.pattern === 'byTopic'
			? rows.map(item => ({ ...item, reviewId: item.id }))
			: rows
		return {
			type: 'scaleChart',
			data: { ...data, title: group.title ?? data.title, chart: group.view, items }
		}
	})
}

function reviews(quiz: KnowledgeQuiz, data: AnswerReviewData): ResultBlock[] {
	return Object.entries(quiz.topics).map(([id, topic]) => {
		const items = data.items.filter(item => quiz.questions[item.n - 1].topic === id)
		return {
			type: 'answerReview',
			data: {
				topic: { id, label: topic.label },
				items,
				total: items.length,
				correctCount: items.filter(item => item.correct).length
			}
		}
	})
}

/** Одна точка сборки для страницы, PDF и истории. Дополнения вставляются после всей группы. */
export function assemble(
	quiz: AnyQuiz,
	builders: Partial<SlotBuilders<ResultSlot>>,
	key: string
): ResultBlock[] {
	const plan = resolveResultPlan(quiz)
	const blocks: ResultBlock[] = []
	for (const slot of plan.slots) {
		const build = builders[slot]
		if (!build) throw new Error(`${quiz.slug}: нет данных для блока ${slot}`)
		const block = build()
		if (block.type === 'scaleChart') {
			blocks.push(...charts(block.data, plan))
		} else if (block.type === 'answerReview' && quiz.kind === 'knowledge' && plan.pattern === 'byTopic') {
			blocks.push(...reviews(quiz, block.data))
		} else {
			blocks.push(block)
		}
		for (const extra of quiz.template?.add ?? []) {
			if (extra.after === slot) {
				blocks.push({ type: 'list', data: { title: extra.title, items: extra.items[key] } })
			}
		}
	}
	return blocks
}
