import type { ComparisonData } from './blocks'
import { MIN_SAMPLE, type StatsResponse } from './stats-types'

/** Общие данные для экрана и PDF. Пропущенные метрики не заменяем оценкой. */
export function comparisonSummary(
	data: ComparisonData,
	stats?: StatsResponse | null
) {
	const empty = { rows: [], share: null }
	if (!stats || stats.offline)
		return {
			...empty,
			note: 'Статистика сейчас недоступна. Ваш результат от этого не меняется.'
		}
	if (!stats.reliable || stats.count < MIN_SAMPLE) {
		return {
			...empty,
			note: `Сравнение появится, когда наберётся ${MIN_SAMPLE} прохождений. Сейчас их ${stats.count}.`
		}
	}
	const rows = data.metrics.flatMap(({ key, label }) => {
		const value = stats.percentiles[key]
		return Number.isFinite(value) ? [{ key, label, value }] : []
	})
	const share =
		data.type && stats.typeShare != null
			? { title: data.type.title, value: stats.typeShare }
			: null
	if (!rows.length && !share)
		return { ...empty, note: 'Для сравнения по этой шкале пока мало данных.' }
	const explanation = rows.length
		? ' 50-й процентиль — середина группы. Чем выше число, тем выше ваш балл относительно других результатов.'
		: ''
	return {
		rows,
		share,
		note: `Прохождений в выборке — ${stats.count}.${explanation}`
	}
}
