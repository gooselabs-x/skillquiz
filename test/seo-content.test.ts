import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { getAllPosts } from '@/lib/api'
import { getAllQuizzes } from '@/lib/quiz/catalog'
import { quizExample } from '@/lib/quiz/example'
import { postQuizzes, quizPosts, relatedPosts } from '@/lib/seo/related'
import markdownToHtml from '@/lib/helpers/markdownToHtml'

const posts = getAllPosts()
const quizzes = getAllQuizzes()

describe('Контент страниц тестов и статей', () => {
	it('у каждого теста своя обложка и заполненная таблица', async () => {
		const examples = quizzes.map(quizExample)
		expect(new Set(examples.map(e => e.src)).size).toBe(quizzes.length)
		expect(new Set(examples.map(e => e.alt)).size).toBe(quizzes.length)
		for (const e of examples) {
			expect(e.table.length, e.src).toBeGreaterThan(1)
			expect(
				e.table.every(
					row => row.length === e.headers.length && row.every(Boolean)
				),
				e.src
			).toBe(true)
			const meta = await sharp('public' + e.src).metadata()
			expect([meta.width, meta.height]).toEqual([e.width, e.height])
			expect(e.alt).toContain(
				e.rows.reduce((a, b) => (a.percent >= b.percent ? a : b)).value
			)
			for (const row of e.rows) {
				expect(row.percent).toBeGreaterThanOrEqual(0)
				expect(row.percent).toBeLessThanOrEqual(100)
			}
		}
	})

	it('прямые связи имеют приоритет над совпадениями у соседних тестов', () => {
		for (const quiz of quizzes) {
			const links = quizPosts(quiz, posts)
			const direct = posts.filter(p => postQuizzes(p).includes(quiz))
			expect(
				links
					.slice(0, Math.min(3, direct.length))
					.every(p => direct.includes(p)),
				quiz.slug
			).toBe(true)
		}
	})

	it('редактор выбирает порядок статей, исключены повторы и ссылка на себя', () => {
		for (const post of posts) {
			const links = relatedPosts(post, posts).map(p => p.slug)
			expect(links).not.toContain(post.slug)
			expect(new Set(links).size).toBe(links.length)
			expect(links.slice(0, post.related.length)).toEqual(
				post.related.slice(0, 3)
			)
		}
	})

	it('подпись экранируется, у схемы зарезервировано место в тексте', () => {
		const { images, html } = markdownToHtml(
			'![Первый шаг](/images/blog/start-steps.webp "План <дня>")'
		)
		expect(images[0].alt).toBe('Первый шаг')
		expect(html).toMatch(
			/<figcaption>План (?:&lt;|&#x3C;)дня(?:&gt;|>)<\/figcaption>/
		)
		expect(html).toContain('width="1200" height="600"')
		expect(html).toContain('loading="lazy"')
	})
})
