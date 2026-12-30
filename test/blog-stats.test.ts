import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { Pool } from 'pg'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { GET, POST } from '@/app/api/blog-stats/route'

const schema = 'blog_' + randomUUID().replaceAll('-', '')
const db = new Pool({ connectionString: process.env.TEST_DATABASE_URL, options: '-c search_path=' + schema })
vi.mock('@/lib/db', () => ({ getDb: async () => db, isDbUnavailableError: () => false }))

const postId = 'kak-perestat-revnovat'
const url = 'https://skillquiz.ru/api/blog-stats'
const read = (slug = postId) => GET(new Request(url + '?postId=' + slug))
const post = (body: object, origin = 'same-origin') => POST(new Request(url, {
	method: 'POST',
	headers: { 'Content-Type': 'application/json', 'Sec-Fetch-Site': origin },
	body: JSON.stringify({ postId, ...body })
}))

describe.skipIf(!process.env.TEST_DATABASE_URL)('Просмотры и оценки статей', () => {
	beforeAll(async () => {
		await db.query('CREATE SCHEMA ' + schema)
		await db.query(readFileSync('lib/db/schema.sql', 'utf8'))
	})
	afterAll(async () => {
		await db.query('DROP SCHEMA ' + schema + ' CASCADE')
		await db.end()
	})

	it('не принимает неизвестные статьи, оценки вне шкалы и чужие запросы', async () => {
		expect((await read('../other')).status).toBe(400)
		expect((await post({ action: 'view', postId: 'missing-post' })).status).toBe(404)
		expect((await post({ action: 'view' }, 'cross-site')).status).toBe(403)
		for (const value of [0, 6, 2.5, '5']) {
			expect((await post({ action: 'rate', value, voteId: randomUUID() })).status).toBe(400)
		}
		expect((await post({ action: 'rate', value: 4 })).status).toBe(400)
	})

	it('чтение не увеличивает просмотры, одновременные открытия не теряются', async () => {
		expect(await (await read()).json()).toEqual({ views: 0, rating: 0, ratingCount: 0 })
		await Promise.all(Array.from({ length: 5 }, () => post({ action: 'view' })))
		expect(await (await read()).json()).toEqual({ views: 5, rating: 0, ratingCount: 0 })
		expect((await (await read()).json()).views).toBe(5)
	})

	it('учитывает только первую оценку с одним ключом и считает среднее по статье', async () => {
		const vote = { action: 'rate', voteId: randomUUID(), value: 5 }
		await Promise.all([post(vote), post(vote)])
		expect(await (await post({ ...vote, value: 1 })).json()).toMatchObject({ rating: 5, ratingCount: 1 })
		const second = await post({ ...vote, value: 2, voteId: randomUUID() })
		expect(await second.json()).toMatchObject({ rating: 3.5, ratingCount: 2 })
		expect(await (await read('tipy-privyazannosti')).json()).toEqual({ views: 0, rating: 0, ratingCount: 0 })
	})
})
