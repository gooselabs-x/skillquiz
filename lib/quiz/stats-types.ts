export interface StatsResponse {
	count: number
	total?: number
	reliable: boolean
	percentiles: Record<string, number>
	comparisons?: Record<string, ScoreComparison>
	typeShare: number | null
	offline?: boolean
	time?: { count: number; meanSec: number | null }
}

export const MIN_SAMPLE = 30

export type ScoreComparison = {
	direction: 'higher' | 'lower' | 'equal'
	value: number
}
