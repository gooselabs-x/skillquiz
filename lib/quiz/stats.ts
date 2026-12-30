/**
 * Сравнение с другими прошедшими: чтение и запись анонимных результатов.
 * Пока прохождений меньше MIN_SAMPLE, отдаём только их число.
 */

import { recordAttempt, type Attempt } from '@/lib/analytics/attempt'
import { compareScores } from './comparison'
import { getDb, isDbUnavailableError } from '@/lib/db'
import { percentileOf, type Metrics } from './engine'
import type { QuizKind } from './types'

import { timeStats } from './timing'
import { MIN_SAMPLE, type StatsResponse } from './stats-types'

/** Сколько последних прохождений учитывать в сравнении */
const WINDOW = 5000

export async function saveResult(input: {
	quiz: string
	kind: QuizKind
	metrics: Metrics
	code: string
	durationSec: number | null
	attempt?: Attempt
	total: number
}): Promise<void> {
	const db = await getDb()
	const client = await db.connect()
	try {
		await client.query('BEGIN')
		const fresh = !input.attempt || await recordAttempt(client, input.quiz, input.total, input.attempt, input)
		if (fresh) {
			await client.query(
				`INSERT INTO quiz_results (quiz, kind, main, scales, type, answers, duration_sec)
				 VALUES ($1, $2, $3, $4, $5, $6, $7)`,
				[input.quiz, input.kind, input.metrics.main, JSON.stringify(input.metrics.scales),
					input.metrics.type, input.code, input.durationSec]
			)
		}
		await client.query('COMMIT')
	} catch (error) {
		await client.query('ROLLBACK')
		throw error
	} finally {
		client.release()
	}
}

export async function getStats(quiz: string, metrics: Metrics, timedCodeLength?: number): Promise<StatsResponse> {
	const db = await getDb()
	const { rows } = await db.query<{ main: number | null; scales: Record<string, number>; type: string | null; duration_sec: number | null }>(
		`SELECT main, scales, type, duration_sec FROM quiz_results
		 WHERE quiz = $1 AND ($2::int IS NULL OR length(answers) = $2) ORDER BY created_at DESC LIMIT ${WINDOW}`,
		[quiz, timedCodeLength ?? null]
	)
	const count = rows.length
	const total = count === WINDOW
		? (await db.query<{ n: number }>(
			'SELECT count(*)::int AS n FROM quiz_results WHERE quiz = $1 AND ($2::int IS NULL OR length(answers) = $2)',
			[quiz, timedCodeLength ?? null]
		)).rows[0].n
		: count
	const timing = timedCodeLength ? { time: timeStats(rows.map(r => r.duration_sec)) } : {}
	if (count < MIN_SAMPLE) return { ...timing, count, total, reliable: false, percentiles: {}, typeShare: null }

	const percentiles: Record<string, number> = {}
	const comparisons: NonNullable<StatsResponse['comparisons']> = {}
	function compare(key: string, values: number[], value: number) {
		const result = compareScores(values, value)
		if (!result) return
		comparisons[key] = result
		// Старые открытые страницы запрашивают прежнее поле.
		percentiles[key] = percentileOf(values, value)
	}
	if (metrics.main !== null) {
		const values = rows.map(r => r.main).filter((v): v is number => v !== null)
		compare('main', values, metrics.main)
	}
	for (const [key, value] of Object.entries(metrics.scales)) {
		const values = rows
			.map(r => r.scales?.[key])
			.filter((v): v is number => typeof v === 'number')
		compare(key, values, value)
	}
	const typeShare = metrics.type
		? Math.round((rows.filter(r => r.type === metrics.type).length / count) * 100)
		: null
	return { ...timing, count, total, reliable: true, percentiles, comparisons, typeShare }
}

export { isDbUnavailableError }
