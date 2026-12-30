import { NextResponse } from 'next/server'
import { parseAttempt, recordAttempt } from '@/lib/analytics/attempt'
import { getDb, isDbUnavailableError } from '@/lib/db'
import { getQuiz } from '@/lib/quiz/catalog'
import { allow, clientIp } from '@/lib/rate-limit'
import { IS_PREVIEW } from '@/lib/site'

export async function POST(request: Request) {
	if (IS_PREVIEW) return new Response(null, { status: 204 })
	if (!allow(`progress:${clientIp(request)}`, 300, 60_000)) return new Response(null, { status: 429 })
	if (request.headers.get('sec-fetch-site') === 'cross-site' || !request.headers.get('content-type')?.startsWith('application/json')) {
		return new Response(null, { status: 403 })
	}
	const body = await request.json().catch(() => null)
	const quiz = typeof body?.quiz === 'string' && getQuiz(body.quiz)
	const attempt = quiz && parseAttempt(body.attempt, quiz.questions.length)
	if (!quiz || !attempt) return NextResponse.json({ ok: false }, { status: 400 })
	try {
		await recordAttempt(await getDb(), quiz.slug, quiz.questions.length, attempt)
		return new Response(null, { status: 204 })
	} catch (error) {
		if (!isDbUnavailableError(error)) console.error('quiz-progress: ошибка записи', error)
		return NextResponse.json({ ok: false }, { status: 503 })
	}
}
