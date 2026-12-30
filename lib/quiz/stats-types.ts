export interface StatsResponse {
	count: number
	reliable: boolean
	percentiles: Record<string, number>
	typeShare: number | null
	offline?: boolean
	time?: { count: number; meanSec: number | null }
}

export const MIN_SAMPLE = 30
