import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getPostBySlug } from '@/lib/api'
import { getDb, isDbUnavailableError } from '@/lib/db'
import { allow, clientIp } from '@/lib/rate-limit'

const postId = z.string().max(180).regex(/^[a-z0-9-]+$/)
const action = z.discriminatedUnion('action', [
	z.object({ postId, action: z.literal('view') }).strict(),
	z.object({ postId, action: z.literal('rate'), value: z.number().int().min(1).max(5), voteId: z.string().uuid() }).strict()
])

async function stats(slug: string, change?: z.infer<typeof action>) {
	if (!getPostBySlug(slug)) return new Response(null, { status: 404 })
	try {
		const db = await getDb()
		if (change?.action === 'view') {
			await db.query(
				'INSERT INTO blog_views (post_id, views) VALUES ($1, 1) ON CONFLICT (post_id) DO UPDATE SET views = blog_views.views + 1',
				[slug]
			)
		} else if (change?.action === 'rate') {
			// При повторе запроса после обрыва связи первая оценка остаётся в силе.
			await db.query(
				'INSERT INTO blog_ratings (post_id, vote_id, score) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
				[slug, change.voteId, change.value]
			)
		}
		const { rows } = await db.query(
			`SELECT COALESCE((SELECT views FROM blog_views WHERE post_id = $1), 0)::float8 AS views,
			        COALESCE(avg(score), 0)::float8 AS rating, count(*)::int AS "ratingCount"
			 FROM blog_ratings WHERE post_id = $1`,
			[slug]
		)
		return NextResponse.json(rows[0], { headers: { 'Cache-Control': 'no-store' } })
	} catch (error) {
		if (!isDbUnavailableError(error)) console.error('blog-stats: ошибка статистики статьи', error)
		return new Response(null, { status: 503 })
	}
}

export async function GET(request: Request) {
	const slug = postId.safeParse(new URL(request.url).searchParams.get('postId'))
	return slug.success ? stats(slug.data) : new Response(null, { status: 400 })
}

export async function POST(request: Request) {
	if (request.headers.get('sec-fetch-site') === 'cross-site' || !request.headers.get('content-type')?.startsWith('application/json')) {
		return new Response(null, { status: 403 })
	}
	const parsed = action.safeParse(await request.json().catch(() => null))
	if (!parsed.success) return new Response(null, { status: 400 })
	const data = parsed.data
	if (!allow(`blog:${data.action}:${clientIp(request)}`, data.action === 'rate' ? 20 : 60, 3_600_000)) {
		return new Response(null, { status: 429 })
	}
	return stats(data.postId, data)
}
