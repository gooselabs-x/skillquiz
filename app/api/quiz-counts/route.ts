import { NextResponse } from 'next/server'
import { getDb, isDbUnavailableError } from '@/lib/db'

// В каталог уходит только число завершений и участников. Лимит выборки
// для сравнения результатов здесь не применяется.
export async function GET() {
	try {
		const db = await getDb()
		const { rows } = await db.query<{ quiz: string; total: number; people: number; tracked: number }>(
			`SELECT r.quiz, r.total, coalesce(p.people, 0) AS people, coalesce(p.tracked, 0) AS tracked
			 FROM (SELECT quiz, count(*)::int AS total FROM quiz_results GROUP BY quiz) r
			 LEFT JOIN (SELECT quiz, count(DISTINCT participant)::int AS people, count(participant)::int AS tracked
			            FROM quiz_attempts WHERE finished_at IS NOT NULL GROUP BY quiz) p USING (quiz)`
		)
		return NextResponse.json(Object.fromEntries(rows.map(({ quiz, ...counts }) => [quiz, counts])), {
			headers: { 'Cache-Control': 'public, max-age=60, stale-while-revalidate=120' }
		})
	} catch (error) {
		if (!isDbUnavailableError(error)) console.error('quiz-counts: ошибка чтения', error)
		return NextResponse.json({}, { headers: { 'Cache-Control': 'no-store' } })
	}
}
