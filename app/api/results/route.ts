import { NextRequest, NextResponse } from 'next/server'
import { parseAttempt } from '@/lib/analytics/attempt'
import { IS_PREVIEW } from '@/lib/site'
import { getQuiz } from '@/lib/quiz/catalog'
import { decodeAnswers } from '@/lib/quiz/codec'
import { computeMetrics } from '@/lib/quiz/engine'
import { isDbUnavailableError, saveResult } from '@/lib/quiz/stats'
import { allow, clientIp } from '@/lib/rate-limit'

/** Только после проверки кода засчитываем завершение и вычисляем баллы. */
export async function POST(request: NextRequest) {
	if (IS_PREVIEW) return NextResponse.json({ ok: true })
	if (request.headers.get('sec-fetch-site') === 'cross-site') return new Response(null, { status: 403 })
	if (!allow(`results:${clientIp(request)}`, 20, 60_000)) {
		return NextResponse.json({ error: 'Слишком много запросов' }, { status: 429 })
	}
	let body: { quiz?: unknown; code?: unknown; durationSec?: unknown; attempt?: unknown }
	try {
		body = await request.json()
	} catch {
		return NextResponse.json({ error: 'Некорректный запрос' }, { status: 400 })
	}
	const quiz = typeof body?.quiz === 'string' ? getQuiz(body.quiz) : undefined
	const answers = quiz && typeof body.code === 'string' ? decodeAnswers(quiz, body.code) : null
	if (!quiz || !answers) return NextResponse.json({ error: 'Неизвестный тест или код' }, { status: 400 })

	const attempt = parseAttempt(body.attempt, answers.length)
	if (body.attempt !== undefined && !attempt) return NextResponse.json({ error: 'Ошибка попытки' }, { status: 400 })
	const duration = typeof body.durationSec === 'number' && body.durationSec > 0 && body.durationSec < 6 * 3600
		? Math.round(body.durationSec)
		: null
	try {
		await saveResult({
			quiz: quiz.slug,
			kind: quiz.kind,
			total: answers.length,
			attempt: attempt ?? undefined,
			metrics: computeMetrics(quiz, answers),
			code: body.code as string,
			durationSec: duration
		})
		return NextResponse.json({ ok: true })
	} catch (error) {
		if (!isDbUnavailableError(error)) console.error('results: ошибка записи', error)
		return NextResponse.json({ ok: false }, { status: 503 })
	}
}
