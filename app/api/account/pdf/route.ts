import { NextResponse, type NextRequest } from 'next/server'
import { currentAccount, fail, guarded } from '@/lib/account/http'
import { entrySchema } from '@/lib/account/summary'
import { getQuiz } from '@/lib/quiz/catalog'
import { decodeAnswers } from '@/lib/quiz/codec'
import { buildResult } from '@/lib/quiz/engine'
import { getStats } from '@/lib/quiz/stats'
import { allow } from '@/lib/rate-limit'
import { SITE } from '@/lib/site'
import { z } from 'zod'

const schema = entrySchema.omit({ at: true }).extend({
	code: z
		.string()
		.max(100)
		.regex(/^a[0-9a-z]+$/),
	durationSec: z.number().int().nonnegative().safe().optional()
})

/** По ссылке можно скачать и чужой разбор, но он не попадёт в историю скачавшего. */
export function POST(request: NextRequest) {
	return guarded(request, async () => {
		const account = await currentAccount(request)
		if (!account) return fail('Войдите, чтобы скачать PDF', 401)
		if (!allow(`pdf:${account}`, 12, 60_000)) return fail('Попробуйте скачать PDF через минуту', 429)
		const input = schema.safeParse(await request.json().catch(() => null))
		if (!input.success) return fail('Проверьте ссылку на результат', 400)
		const { code, durationSec } = input.data
		const quiz = getQuiz(input.data.quiz)
		const answers = quiz && decodeAnswers(quiz, code)
		if (!quiz || !answers) return fail('Проверьте ссылку на результат', 400)

		const result = buildResult(quiz, answers)
		const timed = quiz.kind === 'knowledge' && quiz.timing
		const [{ buildResultPdf }, { pdfAssets }, stats] = await Promise.all([
			import('@/lib/quiz/pdf'),
			import('@/lib/quiz/pdf-assets'),
			getStats(quiz.slug, result.metrics, timed ? code.length : undefined).catch(() => null)
		])
		const pdf = buildResultPdf(result, {
			...(await pdfAssets(result)),
			quizTitle: quiz.title,
			url: `${SITE.url}/tests/${quiz.slug}/result/${code}`,
			date: new Date(),
			stats,
			durationSec: timed ? durationSec : undefined
		})
		return new NextResponse(pdf.output('arraybuffer'), {
			headers: {
				'Content-Type': 'application/pdf',
				'Content-Disposition': `attachment; filename="skillquiz-${quiz.slug}.pdf"`,
				'Cache-Control': 'private, no-store'
			}
		})
	})
}
