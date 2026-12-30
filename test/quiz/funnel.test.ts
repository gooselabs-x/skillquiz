import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { Pool } from 'pg'
import { NextRequest } from 'next/server'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { getQuiz } from '@/lib/quiz/catalog'
import { quizReport } from '@/lib/analytics/report'
import type { Attempt } from '@/lib/analytics/attempt'
import { POST as update } from '@/app/api/quiz-progress/route'
import { POST as finish } from '@/app/api/results/route'
import { GET as counts } from '@/app/api/quiz-counts/route'

const schema = 'funnel_' + randomUUID().replaceAll('-', '')
const db = new Pool({ connectionString: process.env.TEST_DATABASE_URL, options: '-c search_path=' + schema })
vi.mock('@/lib/db', () => ({ getDb: async () => db, isDbUnavailableError: () => false }))

const quiz = 'stress-level'
const total = getQuiz(quiz)!.questions.length
const code = 'a' + '1'.repeat(total)
const request = (body: object) => new NextRequest('https://skillquiz.ru/api', {
	method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ quiz, ...body })
})
const attempt = (): Attempt => ({
	id: randomUUID(), participant: randomUUID(), revision: 1, question: 0, answered: 0,
	resumes: 0, backs: 0, changes: 0, restarted: false, device: 'mobile', source: 'yandex'
})
const send = (a: Attempt) => update(request({ attempt: a }))
const complete = (a: Attempt) => finish(request({ attempt: a, code, durationSec: 103 }))

describe.skipIf(!process.env.TEST_DATABASE_URL)('Воронка теста', () => {
	beforeAll(async () => {
		await db.query('CREATE SCHEMA ' + schema)
		await db.query(readFileSync('lib/db/schema.sql', 'utf8'))
	})
	afterAll(async () => {
		await db.query('DROP SCHEMA ' + schema + ' CASCADE')
		await db.end()
	})
	it('не принимает ответы и фальшивый финиш через события', async () => {
		expect((await update(request({ attempt: { ...attempt(), answers: [1] } }))).status).toBe(400)
		expect((await send({ ...attempt(), question: total + 1 })).status).toBe(400)
		expect((await finish(request({ attempt: attempt(), code: 'a' }))).status).toBe(400)
		expect(await (await counts()).json()).toEqual({})
	})
	it('различает просмотры, выходы, возвраты и повторы, не теряет старые результаты', async () => {
		await finish(request({ code }))
		expect(await (await counts()).json()).toEqual({ [quiz]: { total: 1, people: 0, tracked: 0 } })
		const open = attempt()
		const start = { ...attempt(), question: 1 }
		const progress = { ...start, question: 4, answered: 3, revision: 4 }
		await send(open)
		await send(start)
		await send(progress)
		await send(start)
		await send({ ...attempt(), question: 1, restarted: true })
		await db.query("UPDATE quiz_attempts SET opened_at=now()-interval '2 days', updated_at=now()-interval '25 hours'")
		await send({ ...attempt(), question: 1 })
		const report = await quizReport(db, 7, quiz)
		expect(report.quizzes[0]).toMatchObject({ opened: 4, never_started: 1, started: 3, abandoned: 1, in_progress: 1, restarted: 1 })
		expect(report.exits).toEqual([{ quiz, total, question: 4, abandoned: 1, no_answer: 0 }])
		const resume = { ...progress, revision: 5, resumes: 1, backs: 1, changes: 1 }
		await send(resume)
		await Promise.all([complete(resume), complete(resume)])
		await send({ ...progress, revision: 100 })
		expect(await (await counts()).json()).toEqual({ [quiz]: { total: 2, people: 1, tracked: 1 } })
		await complete({ ...resume, id: randomUUID(), resumes: 0 })
		expect(await (await counts()).json()).toEqual({ [quiz]: { total: 3, people: 1, tracked: 2 } })
		const final = await quizReport(db, 7)
		expect(final.exits).toEqual([])
		expect(final.quizzes[0]).toMatchObject({ started: 4, finished: 2, people_finished: 1, resumed: 1, median_sec: 103, finish_pct: 50 })
		expect(final.sources[0].source).toBe('yandex')
	})
})
