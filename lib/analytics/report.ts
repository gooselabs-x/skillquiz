import type { Pool } from 'pg'

// Когорта определяется датой открытия. Продолжение меняет статус исходной
// попытки, даже если человек вернулся через несколько дней.
export async function quizReport(db: Pool, days: number, slug?: string) {
	const params = [days, slug ?? null]
	const source = `WITH attempts AS (
		SELECT *, updated_at <= now() - interval '24 hours' AS stale,
		       (opened_at AT TIME ZONE 'Europe/Moscow')::date::text AS day
		FROM quiz_attempts
		WHERE opened_at >= now() - $1::int * interval '1 day' AND ($2::text IS NULL OR quiz = $2)
	)`
	const totals = await db.query(source + `
		SELECT quiz, day, device, source,
			count(*)::int AS opened,
			count(*) FILTER (WHERE started_at IS NULL AND stale)::int AS never_started,
			count(started_at)::int AS started,
			count(*) FILTER (WHERE started_at IS NOT NULL AND finished_at IS NULL AND NOT stale AND NOT restarted)::int AS in_progress,
			count(*) FILTER (WHERE started_at IS NOT NULL AND finished_at IS NULL AND stale AND NOT restarted)::int AS abandoned,
			count(*) FILTER (WHERE restarted)::int AS restarted,
			count(*) FILTER (WHERE resumes > 0)::int AS resumed,
			count(*) FILTER (WHERE backs > 0)::int AS went_back,
			count(*) FILTER (WHERE changes > 0)::int AS changed_answer,
			count(finished_at)::int AS finished,
			count(DISTINCT participant) FILTER (WHERE started_at IS NOT NULL)::int AS people_started,
			count(DISTINCT participant) FILTER (WHERE finished_at IS NOT NULL)::int AS people_finished,
			round(100.0 * count(started_at) / count(*), 1)::float AS start_pct,
			round(100.0 * count(finished_at) / nullif(count(started_at), 0), 1)::float AS finish_pct,
			round(avg(duration_sec))::int AS mean_sec,
			percentile_disc(0.5) WITHIN GROUP (ORDER BY duration_sec) AS median_sec
		FROM attempts
		GROUP BY GROUPING SETS ((quiz), (quiz, day), (quiz, device), (quiz, source))
		ORDER BY quiz, day NULLS FIRST, device NULLS FIRST, source NULLS FIRST`, params)
	const exits = await db.query(source + `
		SELECT quiz, total, question, count(*)::int AS abandoned,
		       count(*) FILTER (WHERE answered = 0)::int AS no_answer
		FROM attempts
		WHERE stale AND started_at IS NOT NULL AND finished_at IS NULL AND NOT restarted
		GROUP BY quiz, total, question ORDER BY quiz, abandoned DESC, question`, params)
	const rows = totals.rows
	return {
		quizzes: rows.filter(r => !r.day && !r.device && !r.source),
		daily: rows.filter(r => r.day),
		devices: rows.filter(r => r.device),
		sources: rows.filter(r => r.source),
		exits: exits.rows
	}
}
