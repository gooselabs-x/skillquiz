import { pluralizeRu } from '../utils/pluralize'
import type { ComparisonData } from './blocks'
import {
	MIN_SAMPLE,
	type ScoreComparison,
	type StatsResponse
} from './stats-types'

// Равные баллы нельзя засчитывать ни как более высокие, ни как более низкие.
export function compareScores(
	scores: number[],
	score: number
): ScoreComparison | null {
	if (scores.length < MIN_SAMPLE) return null
	let below = 0
	let above = 0
	for (const other of scores) {
		if (other < score) below++
		else if (other > score) above++
	}
	const equal = scores.length - below - above
	const count = Math.max(below, above, equal)
	const direction =
		count === equal ? 'equal' : count === below ? 'higher' : 'lower'
	const value =
		count === scores.length
			? 100
			: Math.min(99, Math.round((100 * count) / scores.length))
	return { direction, value }
}

export function comparisonText(
	data: ComparisonData,
	comparison: ScoreComparison
) {
	const { direction, value } = comparison
	const subject =
		data.quiz === 'stress-level' ? 'Ваш уровень стресса' : 'Ваш результат'
	const word = direction === 'higher' ? 'выше' : 'ниже'
	const prefix =
		direction === 'equal' ? 'Такой же результат' : `${subject} ${word}, чем`
	const lead = `${prefix} ${value === 100 ? 'у' : 'примерно у'}`
	const percent = value === 100 ? 'всех' : `${value}%`
	const end = 'участников теста.'
	return { lead, percent, end, text: `${lead} ${percent} ${end}` }
}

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
		const item = stats.comparisons?.[key]
		if (!item || !Number.isFinite(item.value)) return []
		return [{ key, label, ...item, ...comparisonText(data, item) }]
	})
	const share =
		data.type && stats.typeShare != null
			? { title: data.type.title, value: stats.typeShare }
			: null
	if (!rows.length && !share)
		return { ...empty, note: 'Для сравнения по этой шкале пока мало данных.' }
	return {
		rows,
		share,
		note: `В выборке ${stats.count.toLocaleString('ru-RU')} ${pluralizeRu(stats.count, ['прохождение', 'прохождения', 'прохождений'])}. Повторные попытки учитываются.`
	}
}
