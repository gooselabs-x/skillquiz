import { z } from 'zod'
import type { Pool, PoolClient } from 'pg'

const counter = z.number().int().min(0).max(1_000_000)
export const attemptSchema = z.object({
	id: z.string().uuid(),
	participant: z.string().uuid().nullable(),
	device: z.enum(['mobile', 'tablet', 'desktop']),
	source: z.enum(['yandex', 'google', 'other-search', 'social', 'paid', 'referral', 'direct', 'internal']),
	revision: counter,
	question: counter,
	answered: counter,
	resumes: counter,
	backs: counter,
	changes: counter,
	restarted: z.boolean()
}).strict()

export type Attempt = z.infer<typeof attemptSchema>

export function parseAttempt(value: unknown, total: number) {
	const parsed = attemptSchema.safeParse(value)
	if (!parsed.success) return null
	const a = parsed.data
	if (a.question > total || a.answered > total || a.question > a.answered + 1) return null
	if (a.question === 0 && (a.answered || a.restarted || a.changes || a.backs || a.resumes)) return null
	return a
}

// Нулевой вопрос означает просмотр. Только подтверждённый код результата
// из /api/results может закрыть попытку. Поздние пакеты её не переоткроют.
export async function recordAttempt(
	db: Pool | PoolClient, quiz: string, total: number, a: Attempt,
	completion?: { durationSec: number | null }
) {
	const result = await db.query(
		`INSERT INTO quiz_attempts AS prev
		 (quiz, attempt, participant, source, device, total, revision, question, answered,
		  resumes, backs, changes, restarted, started_at, finished_at, duration_sec)
		 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,
		         CASE WHEN $8::int > 0 THEN now() END, CASE WHEN $14::boolean THEN now() END, $15)
		 ON CONFLICT (quiz, attempt) DO UPDATE SET
		  participant = COALESCE(prev.participant, excluded.participant),
		  started_at = COALESCE(prev.started_at, excluded.started_at),
		  revision = excluded.revision, question = excluded.question,
		  answered = GREATEST(prev.answered, excluded.answered),
		  resumes = GREATEST(prev.resumes, excluded.resumes),
		  backs = GREATEST(prev.backs, excluded.backs), changes = GREATEST(prev.changes, excluded.changes),
		  restarted = excluded.restarted, updated_at = now(),
		  finished_at = excluded.finished_at, duration_sec = excluded.duration_sec
		 WHERE prev.finished_at IS NULL AND prev.total = excluded.total
		   AND ($14 OR (NOT prev.restarted AND excluded.revision > prev.revision))`,
		[quiz, a.id, a.participant, a.source, a.device, total, a.revision,
			completion ? total : a.question, completion ? total : a.answered,
			a.resumes, a.backs, a.changes, !completion && a.restarted, !!completion, completion?.durationSec ?? null]
	)
	return result.rowCount === 1
}
